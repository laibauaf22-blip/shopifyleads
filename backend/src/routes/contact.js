import { Router } from 'express';
import { submitSalesInquiry } from '../controllers/contactController.js';

const router = Router();

// "Contact our sales team" form (guest preview popup on the industry pages).
router.post('/sales', submitSalesInquiry);

export default router;