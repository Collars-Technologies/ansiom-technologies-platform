package com.ansiom.api.common;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.util.Map;

/** English is the fallback language, so it can never be missing. */
@Target({FIELD, PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = RequiresEnglish.Check.class)
public @interface RequiresEnglish {
  String message() default "English text is required";

  Class<?>[] groups() default {};

  Class<? extends Payload>[] payload() default {};

  class Check implements ConstraintValidator<RequiresEnglish, Map<Lang, ?>> {
    @Override
    public boolean isValid(Map<Lang, ?> value, ConstraintValidatorContext context) {
      return value != null && value.get(Lang.en) != null;
    }
  }
}
