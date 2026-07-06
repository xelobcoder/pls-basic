'use client';

import Link from "next/link";
import { Card, Button, Row, Col, Container } from "react-bootstrap";

export default function LaboratoryDashboard() {
	const dashboardItems = [
		{
			title: "Patients",
			description: "Manage patient records, billing, and services",
			href: "/patients",
			icon: "👥",
			color: "primary"
		},
		{
			title: "Practitioners",
			description: "Manage healthcare practitioners and staff",
			href: "/practitioners",
			icon: "👨‍⚕️",
			color: "success"
		},
		{
			title: "Organizations",
			description: "Manage healthcare organizations and facilities",
			href: "/organizations",
			icon: "🏥",
			color: "info"
		},
		{
			title: "Reports",
			description: "View analytics and generate reports",
			href: "/reports",
			icon: "📊",
			color: "warning"
		},
		{
			title: "Settings",
			description: "Configure system settings and preferences",
			href: "/settings",
			icon: "⚙️",
			color: "secondary"
		},
		{
			title: "Analytics",
			description: "View revenue and performance analytics",
			href: "/analytics",
			icon: "📈",
			color: "danger"
		}
	];

	return (
		<Container className="py-5">

			<Row className="g-4">
				{dashboardItems.map((item, index) => (
					<Col key={index} lg={4} md={6}>
						<Card className="h-100 shadow-sm hover-shadow transition-all">
							<Card.Body className="d-flex flex-column text-center p-4">
								<div className="mb-3">
									<span className="display-4">{item.icon}</span>
								</div>
								<Card.Title className="h5 fw-bold mb-3">{item.title}</Card.Title>
								<Card.Text className="text-muted mb-4" style={{ flexGrow: 1 }}>
									{item.description}
								</Card.Text>
								<Link href={item.href} className="mt-auto">
									<Button variant={item.color} className="w-100">
										Access {item.title}
									</Button>
								</Link>
							</Card.Body>
						</Card>
					</Col>
				))}
			</Row>
		</Container>
	);
}
