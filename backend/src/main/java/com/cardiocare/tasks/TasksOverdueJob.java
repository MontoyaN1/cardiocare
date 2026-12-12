package com.cardiocare.tasks;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * RF-12: identificación periódica de actividades pendientes y vencidas.
 * Solo registra el conteo — jamás datos clínicos en logs (regla dura 1).
 */
@Component
public class TasksOverdueJob {

    private static final Logger log = LoggerFactory.getLogger(TasksOverdueJob.class);

    private final TaskRepository tasks;

    TasksOverdueJob(TaskRepository tasks) {
        this.tasks = tasks;
    }

    @Scheduled(cron = "0 */5 * * * *")
    void reportarVencidas() {
        log.info("tareas vencidas detectadas: {}", tasks.countOverdue());
    }
}
