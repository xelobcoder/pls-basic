package utils

import (
    "log"
    "os"
    "path/filepath"
)

type LoggerAdapter struct {
    logger *log.Logger
}

func NewLoggerAdapter(logger *log.Logger) *LoggerAdapter {
    logFile, err := os.OpenFile(
        filepath.Join("logs", "analytics.log"),
        os.O_CREATE|os.O_WRONLY|os.O_APPEND,
        0666,
    )
    if err != nil {
        // Ensure logs directory exists
        os.MkdirAll("logs", os.ModePerm)
        logFile, _ = os.OpenFile(
            filepath.Join("logs", "analytics.log"),
            os.O_CREATE|os.O_WRONLY|os.O_APPEND,
            0666,
        )
    }
    
    return &LoggerAdapter{
        logger: log.New(logFile, "ANALYTICS: ", log.Ldate|log.Ltime|log.Lshortfile),
    }
}

func (l *LoggerAdapter) Error(args ...interface{}) {
    l.logger.Print(args...)
}

func (l *LoggerAdapter) Errorf(format string, args ...interface{}) {
    l.logger.Printf(format, args...)
}