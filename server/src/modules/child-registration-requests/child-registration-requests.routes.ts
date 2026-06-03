import { Router } from 'express';

import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './child-registration-requests.controller.js';

const router = Router();

router.post('/', asyncHandler(controller.submit));
router.get('/', asyncHandler(controller.list));
router.patch('/:id/approve', asyncHandler(controller.approve));
router.patch('/:id/reject', asyncHandler(controller.reject));

export default router;
