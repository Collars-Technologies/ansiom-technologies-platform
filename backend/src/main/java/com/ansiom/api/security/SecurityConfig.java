package com.ansiom.api.security;

import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.HEAD;

import com.ansiom.api.common.error.Problems;
import com.ansiom.api.config.AppProperties;
import com.ansiom.api.user.User;
import com.ansiom.api.user.UserRepository;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Base64;
import java.util.List;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import tools.jackson.databind.json.JsonMapper;

/** The single place that decides who may call what. Anything not listed is refused. */
@Configuration
class SecurityConfig {
  static final String ISSUER = "ansiom-api";

  private static final String SUPER = "SUPER_ADMIN";
  private static final String SALES = "SALES";
  private static final String CONTENT = "CONTENT";
  private static final String ADMIN = "/api/v1/admin";

  private static final String[] OPEN = {
    "/actuator/health", "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html", "/error"
  };
  private static final String[] CATALOGUE = {
    ADMIN + "/machines/**",
    ADMIN + "/divisions/**",
    ADMIN + "/categories/**",
    ADMIN + "/industries/**"
  };
  private static final String[] SITE_CONTENT = {
    ADMIN + "/dashboard/content",
    ADMIN + "/media/**",
    ADMIN + "/pages/**",
    ADMIN + "/blog/**",
    ADMIN + "/testimonials/**",
    ADMIN + "/faqs/**",
    ADMIN + "/banners/**",
    ADMIN + "/redirects/**",
    ADMIN + "/website/**"
  };
  private static final String[] CUSTOMERS = {
    ADMIN + "/enquiries/**", ADMIN + "/dashboard/enquiries", ADMIN + "/newsletter/**"
  };
  private static final String[] SYSTEM = {
    ADMIN + "/users/**", ADMIN + "/settings/**", ADMIN + "/audit-log/**"
  };

  @Bean
  SecurityFilterChain api(
      HttpSecurity http, Converter<Jwt, AbstractAuthenticationToken> staffToken, JsonMapper json)
      throws Exception {
    // CSRF protection is off because nothing relies on ambient credentials: requests carry a bearer
    // token, and the refresh cookie is SameSite=Strict.
    return http.csrf(c -> c.disable())
        .cors(Customizer.withDefaults())
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(a ->
            a.requestMatchers(OPEN)
                .permitAll()
                .requestMatchers(GET, "/media/**")
                .permitAll()
                .requestMatchers(HEAD, "/media/**")
                .permitAll()
                .requestMatchers("/api/v1/auth/me/**")
                .authenticated()
                .requestMatchers(
                    DELETE, ADMIN + "/enquiries/*/permanent", ADMIN + "/machines/*/permanent")
                .hasRole(SUPER)
                .requestMatchers(CUSTOMERS)
                .hasAnyRole(SUPER, SALES)
                .requestMatchers(SYSTEM)
                .hasRole(SUPER)
                .requestMatchers(GET, CATALOGUE)
                .hasAnyRole(SUPER, SALES, CONTENT)
                .requestMatchers(CATALOGUE)
                .hasAnyRole(SUPER, CONTENT)
                .requestMatchers(SITE_CONTENT)
                .hasAnyRole(SUPER, CONTENT)
                .requestMatchers(ADMIN + "/**")
                .denyAll()
                .requestMatchers("/api/v1/**")
                .permitAll()
                .anyRequest()
                .denyAll())
        .oauth2ResourceServer(o ->
            o.jwt(j -> j.jwtAuthenticationConverter(staffToken))
                .authenticationEntryPoint((req, res, e) ->
                    write(res, json, HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Please sign in"))
                .accessDeniedHandler((req, res, e) ->
                    write(
                        res,
                        json,
                        HttpStatus.FORBIDDEN,
                        "FORBIDDEN",
                        "Your role does not allow this")))
        .build();
  }

  /** Looks the person up on every request, so a role change or deactivation applies at once. */
  @Bean
  Converter<Jwt, AbstractAuthenticationToken> staffToken(UserRepository users) {
    // A lambda would hide the generic types Spring needs to see.
    return new Converter<>() {
      @Override
      public AbstractAuthenticationToken convert(Jwt jwt) {
        User user =
            users
                .findById(Long.valueOf(jwt.getSubject()))
                .filter(User::isActive)
                .orElseThrow(() -> new BadCredentialsException("Unknown user"));
        Number version = jwt.getClaim(AuthService.TOKEN_VERSION);
        if (version == null || version.intValue() != user.getTokenVersion()) {
          throw new BadCredentialsException("Token cancelled");
        }
        var role = new SimpleGrantedAuthority("ROLE_" + user.getRole());
        return new JwtAuthenticationToken(jwt, List.of(role), jwt.getSubject());
      }
    };
  }

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  JwtEncoder jwtEncoder(AppProperties props) {
    return new NimbusJwtEncoder(new ImmutableSecret<>(key(props)));
  }

  @Bean
  JwtDecoder jwtDecoder(AppProperties props) {
    NimbusJwtDecoder decoder =
        NimbusJwtDecoder.withSecretKey(key(props)).macAlgorithm(MacAlgorithm.HS256).build();
    decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(ISSUER));
    return decoder;
  }

  @Bean
  CorsConfigurationSource corsConfigurationSource(AppProperties props) {
    CorsConfiguration cors = new CorsConfiguration();
    cors.setAllowedOrigins(props.allowedOrigins());
    cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
    cors.setAllowedHeaders(List.of("Authorization", "Content-Type", "Idempotency-Key"));
    cors.setExposedHeaders(List.of("X-Trace-Id", "Content-Disposition"));
    cors.setAllowCredentials(true);
    cors.setMaxAge(3600L);
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", cors);
    return source;
  }

  private static SecretKey key(AppProperties props) {
    return new SecretKeySpec(Base64.getDecoder().decode(props.jwtSecret()), "HmacSHA256");
  }

  private static void write(
      HttpServletResponse response, JsonMapper json, HttpStatus status, String code, String title)
      throws IOException {
    response.setStatus(status.value());
    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    response.setCharacterEncoding("UTF-8");
    response
        .getWriter()
        .write(json.writeValueAsString(Problems.of(status, code, title, List.of())));
  }
}
