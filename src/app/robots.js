export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/pdf', '/pdf/proxy'],
      },
      {
        userAgent: ['Googlebot', 'GoogleOther', 'Google-InspectionTool', 'Bingbot'],
        allow: '/',
        disallow: ['/api/pdf', '/pdf/proxy', '/api/'],
      },
    ],
  };
}
