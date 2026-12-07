package com.careerops.annotation;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a method that takes a {@code userId} argument which must match the
 * authenticated caller. The aspect only enforces when {@link #param()} is
 * {@code "userId"}.
 *
 * <p>Do <strong>not</strong> use this for resource ids ({@code userJobId},
 * {@code contactId}, etc.) — those must be checked with
 * {@code findByIdAndUserId} (or equivalent) in the controller/service.
 * Comparing a resource UUID to the caller UUID always fails and 403s the request.
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface ResourceOwner {
    /**
     * Name of the method parameter that holds the caller's user UUID.
     * Only {@code "userId"} is enforced by the aspect; other names are ignored.
     */
    String param() default "";

    /**
     * Error code returned when ownership check fails.
     */
    String errorCode() default "RESOURCE_ACCESS_DENIED";
}
