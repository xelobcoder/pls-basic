'use client';

import { useApp } from '@/context/AppContext';
import { Button } from 'react-bootstrap';
import { Badge } from 'react-bootstrap';
import { Settings, LogOut, Shield, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { useState, useEffect } from 'react';

export function Header() {
  const { user } = useApp();
  const [loginTime, setLoginTime] = useState<string>('');

  useEffect(() => {
    if (user?.loginTime) {
      setLoginTime(format(user.loginTime, 'HH:mm:ss'));
    }
  }, [user?.loginTime]);

  return (
    <header className="border-bottom bg-white shadow-sm" style={{ borderColor: 'rgba(13, 110, 253, 0.1)' }}>
      <div className="d-flex align-items-center px-4 py-3 justify-content-between" style={{ height: '64px' }}>
        {/* Logo and Title */}
        <div className="d-flex align-items-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="p-2 rounded-3 shadow-sm" style={{ backgroundColor: 'rgba(13, 110, 253, 0.1)' }}>
              <Shield className="text-primary" size={24} />
            </div>
            <div>
              <h2 className="h5 mb-0 fw-bold text-dark">
                Prime Basic
              </h2>
              <Badge bg="secondary" className="text-xs" style={{ backgroundColor: 'rgba(13, 110, 253, 0.1)', color: '#0d6efd', border: '1px solid rgba(13, 110, 253, 0.2)' }}>
                Laboratory System
              </Badge>
            </div>
          </div>
        </div>

        {/* Right Side Actions */}
        <div className="d-flex align-items-center gap-3">
          {/* Login Time */}
          <div className="d-none d-md-flex align-items-center gap-2 px-3 py-2 rounded-2" style={{ backgroundColor: 'rgba(13, 110, 253, 0.05)', border: '1px solid rgba(13, 110, 253, 0.1)' }}>
            <Clock className="text-primary" size={16} />
            <span className="small fw-medium text-dark">
              Login: {loginTime}
            </span>
          </div>

          {/* Settings */}
          <Button variant="outline-primary" size="sm" className="d-flex align-items-center justify-content-center p-2 border-0" style={{ width: '40px', height: '40px', backgroundColor: 'transparent' }}>
            <Settings size={20} />
          </Button>

          {/* Logout */}
          <Button variant="outline-danger" size="sm" className="d-flex align-items-center justify-content-center p-2 border-0" style={{ width: '40px', height: '40px', backgroundColor: 'transparent' }}>
            <LogOut size={20} />
          </Button>

          {/* User Info */}
          <div className="d-flex align-items-center gap-3 ps-3 border-start" style={{ borderColor: 'rgba(13, 110, 253, 0.1)' }}>
            <div className="text-end d-none d-sm-block">
              <p className="mb-0 small fw-semibold text-dark">{user?.username}</p>
              <p className="mb-0 small text-muted">Administrator</p>
            </div>
            <div className="rounded-3 d-flex align-items-center justify-content-center shadow-sm shrink-0" style={{
              width: '36px',
              height: '36px',
              background: 'linear-gradient(135deg, rgba(13, 110, 253, 0.2) 0%, rgba(13, 110, 253, 0.3) 100%)'
            }}>
              <span className="small fw-bold text-primary">
                {user?.username?.charAt(0).toUpperCase() || 'U'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}