package routes

import (
    "primebasic/handlers"
    "github.com/gofiber/fiber/v2"
)

func SetupPaymentHistoryRoutes(router fiber.Router, handler *handlers.PaymentHistoryHandler) {
    paymentHistory := router.Group("/payment-history")  
    paymentHistory.Post("/bulk", handler.CreateBulkPayments)
    paymentHistory.Get("/billing/:billingId", handler.GetByBillingID)
}