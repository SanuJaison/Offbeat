import { Router } from 'express';
import { searchLocations } from '../services/location-search.js';

const router = Router();
router.get('/locations/search', async (req, res) => {
  const data = await searchLocations(req.query);
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ success: true, data });
});
export default router;
