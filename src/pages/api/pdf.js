import { handlePdfProxy } from '@/lib/pdf-route';

export const config = {
  api: {
    responseLimit: false,
  },
  maxDuration: 120,
};

export default function handler(req, res) {
  return handlePdfProxy(req, res);
}
