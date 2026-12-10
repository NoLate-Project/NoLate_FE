/** SNS 가입 시 이메일 대신 저장한 내부 주소는 표시하거나 검색에 사용하지 않는다. */
export function publicAccountText(value?: string | null) {
    const text = value?.trim();
    return text && !text.toLowerCase().endsWith("@social.local") ? text : undefined;
}
