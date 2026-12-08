package com.cardiocare.auth;

import com.cardiocare.common.UnauthorizedException;
import com.cardiocare.users.User;
import com.cardiocare.users.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional(readOnly = true)
    public TokenResponse login(LoginRequest request) {
        User user = userRepository.findByUsername(request.username()).orElseThrow(UnauthorizedException::new);
        if (!user.isEnabled() || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException();
        }
        return new TokenResponse(jwtService.generate(user), jwtService.expiresAt(), UserSessionDto.from(user));
    }

    @Transactional(readOnly = true)
    public UserSessionDto me(String username) {
        return userRepository.findByUsername(username).map(UserSessionDto::from).orElseThrow(UnauthorizedException::new);
    }
}
