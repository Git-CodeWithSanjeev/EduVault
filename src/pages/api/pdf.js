import { handlePdfProxy } from '@/lib/pdf-route';

export const config = {
  api: {
    responseLimit: '20mb',
  },
  maxDuration: 30,
};

export default function handler(req, res) {
  return handlePdfProxy(req, res);
}
