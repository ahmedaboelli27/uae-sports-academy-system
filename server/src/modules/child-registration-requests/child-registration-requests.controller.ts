import type { Request, Response } from 'express';

import { sendSuccess } from '../../utils/api-response.js';
import { paramId } from '../../utils/params.js';
import { submitChildRequestSchema } from './child-registration-requests.validation.js';
import * as service from './child-registration-requests.service.js';

export async function submit(req: Request, res: Response) {
  const body = submitChildRequestSchema.parse(req.body);
  const result = await service.submitChildRequest(req.user as never, body);

  return sendSuccess(
    res,
    result,
    'يتم مراجعة طلبك وسوف نقوم بالرد عليك',
    201,
  );
}

export async function list(req: Request, res: Response) {
  const result = await service.listChildRequests(req.user as never);
  return sendSuccess(res, result, 'Child registration requests loaded');
}

export async function approve(req: Request, res: Response) {
  const result = await service.approveChildRequest(
    req.user as never,
    paramId(req.params.id),
  );

  return sendSuccess(res, result, 'Child registration request approved');
}

export async function reject(req: Request, res: Response) {
  const result = await service.rejectChildRequest(
    req.user as never,
    paramId(req.params.id),
  );

  return sendSuccess(res, result, 'Child registration request rejected');
}
