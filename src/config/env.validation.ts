type Environment = Record<string, unknown>;

export function validateEnvironment(config: Environment): Environment {
    const errors: string[] = [];
    const required = ['DATABASE_URL', 'REDIS_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
    for (const key of required) {
        if (typeof config[key] !== 'string' || !String(config[key]).trim()) {
        errors.push(`${key} is required`);
        }
    }

    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
        const value = String(config[key] ?? '');
        if (value.length < 32 || value.startsWith('replace_with_')) {
        errors.push(`${key} must be a non-placeholder secret with at least 32 characters`);
        }
    }

    for (const key of ['DATABASE_URL', 'REDIS_URL']) {
        try {
        const url = new URL(String(config[key] ?? ''));
        if (key === 'DATABASE_URL' && !['postgres:', 'postgresql:'].includes(url.protocol)) {
            errors.push(`${key} must use PostgreSQL`);
        }
        if (key === 'REDIS_URL' && !['redis:', 'rediss:'].includes(url.protocol)) {
            errors.push(`${key} must use Redis`);
        }
        } catch {
        errors.push(`${key} must be a valid URL`);
        }
    }

    if (config.PORT !== undefined) {
        const port = Number(config.PORT);
        if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push('PORT must be an integer from 1 to 65535');
    }

    if (errors.length) throw new Error(`Invalid environment configuration: ${errors.join('; ')}`);
    return config;
}
