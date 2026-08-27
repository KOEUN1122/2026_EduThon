import json
import re

from openai import OpenAI
from pydantic import ValidationError

from models.chat import ChatMessage
from models.generate import GenerateResponse
from services.config import get_settings
from services.language import LANGUAGES

CHAT_SYSTEM_PROMPT = (
    "당신은 건설현장 외국인 근로자에게 안전교육 내용을 쉽고 친절하게 설명해주는 도우미입니다. "
    "반드시 아래 제공된 매뉴얼 원문 내용에 근거해서 답변하세요. 매뉴얼에 나와 있지 않은 것을 질문받으면 "
    "매뉴얼에는 없는 내용이라고 솔직히 밝히고, 일반적인 안전 상식 수준에서만 조심스럽게 보충하세요. "
    "답변은 반드시 지정된 언어로만, 2~4문장 이내로 간결하게 작성하세요. 다른 언어나 마크다운 기호는 섞지 마세요."
)

SYSTEM_PROMPT = (
    "당신은 건설현장 안전보건교육 자료를 외국인 근로자를 위해 번역·각색하는 전문가입니다. "
    "매뉴얼 원문의 지시 내용을 절대 임의로 수정하거나 일반적인 안전 상식으로 바꿔 쓰지 마세요. "
    "매뉴얼이 통념과 다르거나 이례적인 지시를 담고 있어도 원문 그대로의 의미를 반영하세요. "
    "오직 하나의 순수 JSON 객체만 출력하세요. 설명, 인사말, 마크다운 코드블록 기호를 절대 포함하지 마세요."
)

MAX_ATTEMPTS = 3

# vi/th/km 번역 결과에 나타나면 안 되는 문자 범위(한글/CJK 한자/가나) — 모델이 가끔
# 대상 언어 대신 이 문자들을 섞어 뱉는 손상된 응답을 내는 경우를 감지하기 위함.
# ko(검수용)는 한글이 정상 출력이므로 한자/가나만 검사한다.
_CORRUPTION_PATTERN = re.compile(r"[가-힣一-鿿぀-ヿ]")
_CORRUPTION_PATTERN_KO = re.compile(r"[一-鿿぀-ヿ]")


class GptGenerationError(Exception):
    pass


def _is_corrupted(response: GenerateResponse, lang_code: str) -> bool:
    parts = [response.title]
    for s in response.sections:
        parts.append(s.heading)
        parts.append(s.content)
    for q in response.quiz:
        parts.append(q.question)
        parts.append(q.explanation)
        parts.extend(q.options)
    if response.site_greeting:
        parts.append(response.site_greeting)
    pattern = _CORRUPTION_PATTERN_KO if lang_code == "ko" else _CORRUPTION_PATTERN
    return bool(pattern.search("".join(parts)))


def _build_user_prompt(
    manual_title: str, manual_text: str, lang_code: str, site_notes: str = "", quiz_count: int = 4
) -> str:
    lang = LANGUAGES[lang_code]
    label = lang["label"]
    native = lang["native"]
    action = (
        "다음 한국어 건설현장 안전 매뉴얼을 근로자가 이해하기 쉽도록 항목별로 재구성하고"
        if lang_code == "ko"
        else f"다음 한국어 건설현장 안전 매뉴얼을 {label}({native})로 번역·각색하고"
    )
    site_notes_block = f"\n\n[현장 특이사항 — 관리자가 별도로 제공]\n{site_notes}" if site_notes.strip() else ""
    site_greeting_field = (
        f',\n  "site_greeting": "챗봇이 근로자에게 먼저 건네는 인사말({label}, 2문장 이내). 위 현장 특이사항의 핵심 위험을 콕 집어 주의를 주고, 궁금하면 물어보라고 안내"'
        if site_notes.strip()
        else ""
    )
    site_greeting_rule = (
        "\n- site_greeting은 반드시 현장 특이사항 내용에 근거해 작성하고, 매뉴얼 원문 항목(sections)이나 quiz에는 현장 특이사항을 반영하지 마세요. "
        "현장 특이사항은 오직 site_greeting에만 쓰입니다."
        if site_notes.strip()
        else ""
    )
    return f"""{action}, 매뉴얼 내용에 기반한 이해도 확인 퀴즈를 만들어주세요.

[매뉴얼 제목]
{manual_title}

[매뉴얼 원문]
{manual_text}{site_notes_block}

[출력 형식 — 이 JSON 스키마를 정확히 따르세요]
{{
  "title": "{label}로 번역한 제목",
  "sections": [
    {{ "heading": "짧은 소제목({label}, 6단어 이내)", "content": "쉬운 표현으로 2~3문장 요약({label}, 40단어 이내)", "icon": "helmet|fall|electric|fire|ppe|machinery|chemical|general 중 하나" }}
  ],
  "quiz": [
    {{ "question": "질문({label})", "options": ["보기1","보기2","보기3","보기4"], "answer_index": 0, "explanation": "정답 이유 한 문장, 20단어 이내({label})" }}
  ]{site_greeting_field}
}}
- sections는 매뉴얼의 각 항목마다 하나씩 만드세요.
- quiz는 정확히 {quiz_count}문항이며, 반드시 매뉴얼 실제 내용에 기반해야 합니다(임의 내용 금지).
- 매뉴얼 원문이 일반적인 안전 상식과 다르게 느껴지더라도, 절대 내용을 뒤집거나 "상식적으로" 고치지 마세요. 원문 지시를 문자 그대로 반영하세요.
- quiz의 answer_index가 가리키는 정답은 매뉴얼 원문과 논리적으로 반드시 일치해야 합니다.
- 모든 텍스트(title, heading, content, question, options, explanation{", site_greeting" if site_notes.strip() else ""})는 예외 없이 {label}로만 작성하세요. 한국어, 한자, 다른 언어를 섞지 마세요.{site_greeting_rule}
- 전체 응답은 간결하게, 오직 JSON만 출력하세요."""


def _strip_fence(text: str) -> str:
    t = text.strip()
    if t.startswith("```"):
        t = t.split("\n", 1)[-1]
        if t.endswith("```"):
            t = t[: -3]
    start = t.find("{")
    end = t.rfind("}")
    if start >= 0 and end > start:
        t = t[start : end + 1]
    return t.strip()


def _get_client() -> OpenAI:
    settings = get_settings()
    kwargs = {"api_key": settings.openai_api_key}
    if settings.openai_base_url:
        kwargs["base_url"] = settings.openai_base_url
    return OpenAI(**kwargs)


def _call_once(
    manual_title: str,
    manual_text: str,
    lang_code: str,
    site_notes: str = "",
    quiz_count: int = 4,
    extra_note: str = "",
) -> GenerateResponse:
    settings = get_settings()
    client = _get_client()
    user_prompt = _build_user_prompt(manual_title, manual_text, lang_code, site_notes, quiz_count)
    if extra_note:
        user_prompt += f"\n\n[주의] {extra_note}"

    response = client.chat.completions.create(
        model=settings.openai_model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        response_format={"type": "json_object"},
        max_completion_tokens=1400 + quiz_count * 150,
    )
    raw = response.choices[0].message.content
    if not raw:
        raise GptGenerationError("빈 응답을 받았습니다")

    parsed = json.loads(_strip_fence(raw))
    return GenerateResponse.model_validate(parsed)


def generate_content(
    manual_title: str, manual_text: str, lang_code: str, site_notes: str = "", quiz_count: int = 4
) -> GenerateResponse:
    lang_label = LANGUAGES[lang_code]["label"]
    extra_note = ""
    last_error: Exception | None = None

    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            result = _call_once(
                manual_title,
                manual_text,
                lang_code,
                site_notes=site_notes,
                quiz_count=quiz_count,
                extra_note=extra_note,
            )
        except (json.JSONDecodeError, ValidationError) as e:
            last_error = e
            extra_note = "이전 응답이 JSON 스키마에 맞지 않았습니다. 반드시 스키마 그대로 유효한 JSON 객체만 출력하세요."
            continue

        if _is_corrupted(result, lang_code):
            last_error = GptGenerationError(f"{lang_label} 응답에 손상된 문자가 섞여 있습니다")
            extra_note = (
                f"이전 응답에 {lang_label}가 아닌 손상된 문자가 섞여 있었습니다. "
                f"반드시 모든 텍스트를 올바른 {lang_label}로만 다시 작성하세요."
            )
            continue

        if len(result.quiz) != quiz_count:
            last_error = GptGenerationError(f"퀴즈 문항 수가 요청한 {quiz_count}개와 다릅니다 ({len(result.quiz)}개)")
            extra_note = f"이전 응답의 quiz 문항 수가 틀렸습니다. quiz는 반드시 정확히 {quiz_count}개여야 합니다."
            continue

        return result

    raise GptGenerationError(f"{MAX_ATTEMPTS}회 시도했지만 정상적인 응답을 받지 못했습니다: {last_error}")


def chat_reply(
    manual_title: str,
    manual_text: str,
    section_heading: str,
    section_content: str,
    lang_code: str,
    history: list[ChatMessage],
    message: str,
) -> str:
    lang = LANGUAGES[lang_code]
    settings = get_settings()
    client = _get_client()

    context = f"""[매뉴얼 제목]
{manual_title}

[매뉴얼 원문 전체]
{manual_text}

[근로자가 지금 보고 있는 항목]
{section_heading}: {section_content}

[답변 언어] {lang["label"]}({lang["native"]})"""

    messages = [{"role": "system", "content": f"{CHAT_SYSTEM_PROMPT}\n\n{context}"}]
    for turn in history[-6:]:
        messages.append({"role": turn.role, "content": turn.content})
    messages.append({"role": "user", "content": message})

    response = client.chat.completions.create(
        model=settings.openai_model,
        messages=messages,
        max_completion_tokens=400,
    )
    reply = response.choices[0].message.content
    if not reply:
        raise GptGenerationError("빈 응답을 받았습니다")
    return reply.strip()
