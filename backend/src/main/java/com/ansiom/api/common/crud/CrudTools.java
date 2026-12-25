package com.ansiom.api.common.crud;

import com.ansiom.api.audit.AuditService;
import com.ansiom.api.settings.RedirectRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/** Shared helpers every admin service needs. */
@Component
public record CrudTools(
    AuditService audit, RedirectRepository redirects, ApplicationEventPublisher events) {}
