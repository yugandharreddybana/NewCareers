package com.careerops.aspect;

import com.careerops.annotation.ResourceOwner;
import com.careerops.exception.ApiException;
import com.careerops.util.AuthUtil;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.core.DefaultParameterNameDiscoverer;
import org.springframework.stereotype.Component;

import java.lang.reflect.Method;
import java.util.UUID;

/**
 * Enforces {@link ResourceOwner} only when the named parameter is the
 * authenticated user's own id ({@code userId}).
 *
 * <p>Resource ids ({@code userJobId}, {@code contactId}, {@code id}, …) are
 * never equal to {@code AuthUtil.currentUserId()} — comparing them used to
 * 403 every job/contact/etc. open. Those endpoints already check ownership
 * in the service/controller layer ({@code findByIdAndUserId}).
 */
@Aspect
@Component
public class ResourceOwnerAspect {

    private final DefaultParameterNameDiscoverer parameterNameDiscoverer = new DefaultParameterNameDiscoverer();

    @Around("@annotation(resourceOwner)")
    public Object checkOwnership(ProceedingJoinPoint pjp, ResourceOwner resourceOwner) throws Throwable {
        String targetParam = resourceOwner.param();
        // ponytail: only enforce when the path/arg is literally the caller’s userId.
        // Ownership of jobs/contacts/etc. stays in findByIdAndUserId (and friends).
        if (targetParam == null || targetParam.isBlank() || !"userId".equals(targetParam)) {
            return pjp.proceed();
        }

        UUID currentUserId = AuthUtil.currentUserId();
        MethodSignature signature = (MethodSignature) pjp.getSignature();
        Method method = signature.getMethod();
        Object[] args = pjp.getArgs();
        String[] paramNames = parameterNameDiscoverer.getParameterNames(method);

        UUID claimedUserId = null;
        if (paramNames != null) {
            for (int i = 0; i < paramNames.length; i++) {
                if ("userId".equals(paramNames[i]) && args[i] instanceof UUID uuid) {
                    claimedUserId = uuid;
                    break;
                }
            }
        }

        if (claimedUserId != null && !claimedUserId.equals(currentUserId)) {
            throw ApiException.forbidden(resourceOwner.errorCode());
        }

        return pjp.proceed();
    }
}
