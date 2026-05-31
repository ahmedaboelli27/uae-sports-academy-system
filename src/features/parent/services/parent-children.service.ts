import { ENDPOINTS } from '@/services/api/endpoints';
import { deleteJson, getJson } from '@/services/api/http';

export interface ParentPortalChild {
    id: string;
    studentCode: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: string | null;
    status: string;
    medicalNotes: string | null;
    branch?: { id: string; name?: string; branchName?: string } | null;
    program?: { id: string; name?: string; title?: string } | null;
    subscriptions?: Array<{
        id: string;
        status: string;
        startDate?: string | null;
        endDate?: string | null;
        createdAt: string;
    }>;
    invoices?: Array<{
        id: string;
        invoiceNumber: string;
        amount?: number | string | null;
        totalAmount?: number | string | null;
        status: string;
        dueDate?: string | null;
        createdAt: string;
    }>;
    payments?: Array<{
        id: string;
        amount: number | string;
        currency?: string | null;
        status: string;
        paidAt?: string | null;
        createdAt: string;
    }>;
}

export interface ParentPortalListResponse {
    parent: unknown;
    children: ParentPortalChild[];
}

export interface ParentPortalDetailResponse {
    parent: unknown;
    child: ParentPortalChild & {
        attendanceRecords?: unknown[];
    };
}

interface ApiSuccess<T> {
    success: boolean;
    message?: string;
    data: T;
}

function unwrap<T>(response: T | ApiSuccess<T>): T {
    if (
        typeof response === 'object' &&
        response !== null &&
        'data' in response &&
        'success' in response
    ) {
        return (response as ApiSuccess<T>).data;
    }

    return response as T;
}

export async function getParentChildren() {
    const response = await getJson<ApiSuccess<ParentPortalListResponse> | ParentPortalListResponse>(
        ENDPOINTS.parent.children.list,
    );

    return unwrap(response);
}

export async function getParentChildById(childId: string) {
    const response = await getJson<ApiSuccess<ParentPortalDetailResponse> | ParentPortalDetailResponse>(
        ENDPOINTS.parent.children.detail(childId),
    );

    return unwrap(response);
}

export async function removeParentChild(childId: string) {
    const response = await deleteJson<
        ApiSuccess<{ id: string; removed: boolean; status: string }> | {
            id: string;
            removed: boolean;
            status: string;
        }
    >(ENDPOINTS.parent.children.detail(childId));

    return unwrap(response);
}