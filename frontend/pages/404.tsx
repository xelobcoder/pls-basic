import { Button, Card } from 'react-bootstrap';

export default function NotFound() {
    return (
        <div className="min-vh-100 d-flex align-items-center justify-content-center p-4 bg-light">
            <Card className="w-100 mx-auto" style={{ maxWidth: '28rem' }}>
                <Card.Header className="text-center">
                    <div className="mx-auto mb-4 d-flex h-12 w-12 align-items-center justify-content-center rounded-circle bg-primary">
                        {/* Icon can be added here */}
                    </div>
                    <Card.Title className="fs-3 fw-bold">Page not found</Card.Title>
                    <Card.Text className="fs-6">
                        The page you're looking for doesn't exist or has been moved.
                    </Card.Text>
                </Card.Header>
                <Card.Body>
                    <div className="fs-6 text-muted text-center mb-3">
                        Error 404 - Page not found
                    </div>
                    <div className="d-flex flex-column gap-2">
                        <Button href="/" variant="primary" className="w-100">
                            Go to homepage
                        </Button>
                        <Button variant="outline-secondary" className="w-100" onClick={() => window.history.back()}>
                            Go back
                        </Button>
                    </div>
                </Card.Body>
            </Card>
        </div>
    );
}