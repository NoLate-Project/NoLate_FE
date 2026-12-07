import { apiGet, apiPost } from "./api";
import { type ApiEnvelope, unwrapApiResponse } from "./response";

export type Inquiry = {
    id: number;
    body: string;
    submittedAt: string;
    answer: string | null;
    answeredAt: string | null;
};

export async function getMyInquiries() {
    return unwrapApiResponse(await apiGet<ApiEnvelope<Inquiry[]>>("/api/inquiries"));
}

export async function submitInquiry(body: string) {
    return unwrapApiResponse(await apiPost<ApiEnvelope<Inquiry>, { body: string }>("/api/inquiries", { body }));
}
