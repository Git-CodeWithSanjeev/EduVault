'use client';

import React from 'react';
import NextLink from 'next/link';
import { useRouter, usePathname, useSearchParams, useParams as useNextParams } from 'next/navigation';

const AUTH_REDIRECT_KEY = 'eduvault-redirect-after-auth';
const AUTH_NOTICE_KEY = 'eduvault-login-notice';

export function isSafeInternalPath(path) {
  if (typeof path !== 'string') return false;
  const value = path.trim();
  if (!value.startsWith('/')) return false;
  if (value.startsWith('//') || value.startsWith('/\\') || value.includes('\\')) return false;
  return true;
}

function persistNavState(state) {
  if (!state || typeof window === 'undefined') return;
  try {
    if (isSafeInternalPath(state.from)) {
      sessionStorage.setItem(AUTH_REDIRECT_KEY, state.from);
    }
    if (typeof state.notice === 'string' && state.notice.trim()) {
      sessionStorage.setItem(AUTH_NOTICE_KEY, state.notice.trim());
    }
  } catch {}
}

function stripRouterProps(props = {}) {
  const { state, replace, preventScrollReset, relative, reloadDocument, ...rest } = props;
  return { state, rest };
}

export function Link({ to, href, className, children, onClick, ...props }) {
  const target = to || href || '#';
  const { state, rest } = stripRouterProps(props);
  return (
    <NextLink
      href={target}
      className={className}
      {...rest}
      onClick={(event) => {
        persistNavState(state);
        if (typeof onClick === 'function') onClick(event);
      }}
    >
      {children}
    </NextLink>
  );
}

export function NavLink({ to, href, className, activeClassName = 'active', children, end, onClick, ...props }) {
  const target = to || href || '#';
  const pathname = usePathname();
  const isActive = end ? pathname === target : pathname.startsWith(target);
  const resolvedClass = typeof className === 'function'
    ? className({ isActive })
    : `${className || ''} ${isActive ? activeClassName : ''}`.trim();
  const { state, rest } = stripRouterProps(props);

  return (
    <NextLink
      href={target}
      className={resolvedClass}
      {...rest}
      onClick={(event) => {
        persistNavState(state);
        if (typeof onClick === 'function') onClick(event);
      }}
    >
      {children}
    </NextLink>
  );
}

export function useNavigate() {
  const router = useRouter();
  return (to, options) => {
    if (typeof to === 'number') {
      if (typeof window !== 'undefined') {
        window.history.go(to);
      }
      return;
    }
    persistNavState(options?.state);
    if (options?.replace) {
      router.replace(to);
    } else {
      router.push(to);
    }
  };
}

export function useLocation() {
  const pathname = usePathname() || '/';
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ? `?${searchParams.toString()}` : '';

  return {
    pathname,
    search,
    hash: typeof window !== 'undefined' ? window.location.hash : '',
    key: pathname + search,
  };
}

export function useParams() {
  const params = useNextParams();
  return params || {};
}

export function Navigate({ to, replace }) {
  const router = useRouter();
  React.useEffect(() => {
    if (replace) {
      router.replace(to);
    } else {
      router.push(to);
    }
  }, [to, replace, router]);
  return null;
}

export function useNavigationType() {
  return 'PUSH';
}
