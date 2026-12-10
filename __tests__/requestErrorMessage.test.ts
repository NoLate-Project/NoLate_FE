import { ApiResponseError } from "../src/api/response";
import { requestErrorMessage } from "../src/ui/requestErrorMessage";

describe("화면 오류 안내", () => {
    test.each([
        [new ApiResponseError("Forbidden", { status: 403 }), "이 작업을 할 권한이 없어요."],
        [new Error("Request failed with status code 403"), "이 작업을 할 권한이 없어요."],
        [new Error("Request failed with status code 503"), "다시 시도해 주세요."],
        [new ApiResponseError("일시적인 장애", { status: 500 }), "다시 시도해 주세요."],
        [new Error("Network Error"), "네트워크 상태를 확인한 뒤 다시 시도해 주세요."],
        [new Error("요청 오류 HTTP 502"), "다시 시도해 주세요."],
        [new Error("이름을 입력해 주세요."), "이름을 입력해 주세요."],
    ] as const)("오류 종류에 맞는 문구를 표시한다 (%s)", (error, expected) => {
        expect(requestErrorMessage(error, "다시 시도해 주세요.")).toBe(expected);
    });
});
