'use client';

import '@/styles/admin.css';
import '@/styles/mobile.css';
import React from 'react';
import dynamic from 'next/dynamic';

const AdminPanel = dynamic(
  () => import('@/views/Admin').then((mod) => mod.AdminPanel),
  {
    ssr: false,
    loading: () => (
      <div className="admin-login-wrapper u-144757b">
        <div className="u-74a2d15">
          Loading Admin Console…
        </div>
      </div>
    ),
  }
);

export default function AdminPageRoute() {
  return <AdminPanel />;
}
