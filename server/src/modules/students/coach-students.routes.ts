import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import * as controller from './students.controller.js';

const router = Router();

router.get('/', asyncHandler(controller.listCoachStudents));

export default router;
