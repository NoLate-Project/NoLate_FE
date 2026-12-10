import { ApiResponseError } from "../api/response";

const retry = "잠시 후 다시 시도해 주세요.";

/** 화면용 문구만 바꾼다. 오류 코드와 재시도 여부는 호출부가 원본 오류로 판단한다. */
export function requestErrorMessage(error: unknown, fallback = retry): string {
    const message = error instanceof Error ? error.message.trim() : "";
    const status = error instanceof ApiResponseError ? error.status : undefined;
    if (status === 403 || (status == null && /^(?:403\b|forbidden\b|request failed with status code 403\b)/i.test(message))) {
        return "이 작업을 할 권한이 없어요.";
    }
    if (status != null && status >= 500) return fallback;
    if (/network|timeout|timed out|offline|econn/i.test(message)) {
        return "네트워크 상태를 확인한 뒤 다시 시도해 주세요.";
    }
    if (!/[가-힣]/.test(message) || /status code|https?:\/\/|\bHTTP\s*\d{3}|Exception|\bSQL\b/i.test(message)) return fallback;
    return message;
}
