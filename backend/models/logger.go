package models

// Logger interface for consistency checker
type Logger interface {
    Error(args ...interface{})
    Errorf(format string, args ...interface{})
}