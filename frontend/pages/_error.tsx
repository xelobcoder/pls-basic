'use client';

import { useEffect } from 'react';
import { Button, Card } from 'react-bootstrap';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorProps {
    statusCode?: number;
    title?: string;
}

export default function Error({ statusCode, title }: ErrorProps) {
    useEffect(() => {
        // Log the error to an error reporting service
        console.error('Application error:', statusCode, title);
    }, [statusCode, title]);

    const is404 = statusCode === 404;
    const errorTitle = is404 ? 'Page Not Found' : 'Something went wrong';
    const errorMessage = is404
        ? 'The page you are looking for does not exist.'
        : 'We encountered an unexpected error. Our team has been notified and is working to fix this issue.';

    return (
        <div className="min-vh-100 d-flex align-items-center justify-content-center p-4 bg-light">
            <Card className="w-100 mx-auto" style={{ maxWidth: '28rem' }}>
                <Card.Header className="text-center">
                    <div className="mx-auto mb-4 d-flex h-12 w-12 align-items-center justify-content-center rounded-circle bg-danger">
                        <AlertTriangle className="h-6 w-6 text-white" />
                    </div>
                    <Card.Title className="fs-3 fw-bold">{errorTitle}</Card.Title>
                    <Card.Text className="fs-6">
                        {errorMessage}
                    </Card.Text>
                </Card.Header>
                <Card.Body>
                    <div className="fs-6 text-muted bg-light p-3 rounded font-monospace mb-3">
                        Error Code: {statusCode || 'Unknown'}
                    </div>
                    <div className="d-flex flex-column gap-2">
                        <Button onClick={() => window.location.reload()} className="w-100">
                            <RefreshCw className="me-2" />
                            Try again
                        </Button>
                        <Button variant="outline-secondary" onClick={() => window.location.href = '/'} className="w-100">
                            <Home className="me-2" />
                            Go home
                        </Button>
                    </div>
                </Card.Body>
            </Card>
        </div>
    );
}