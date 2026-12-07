package com.careerops.aspect;

import com.careerops.annotation.ResourceOwner;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.reflect.MethodSignature;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ResourceOwnerAspectTest {

    static class Sample {
        @ResourceOwner(param = "userJobId")
        public String openJob(UUID userJobId) {
            return "ok";
        }
    }

    @Test
    void userJobIdParamDoesNotBlockProceed() throws Throwable {
        ResourceOwnerAspect aspect = new ResourceOwnerAspect();
        Method method = Sample.class.getMethod("openJob", UUID.class);
        ResourceOwner annotation = method.getAnnotation(ResourceOwner.class);

        ProceedingJoinPoint pjp = mock(ProceedingJoinPoint.class);
        MethodSignature signature = mock(MethodSignature.class);
        when(pjp.getSignature()).thenReturn(signature);
        when(signature.getMethod()).thenReturn(method);
        when(pjp.getArgs()).thenReturn(new Object[]{UUID.randomUUID()});
        when(pjp.proceed()).thenReturn("ok");

        Object result = aspect.checkOwnership(pjp, annotation);

        assertEquals("ok", result);
        verify(pjp).proceed();
    }
}
