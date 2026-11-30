import { validateEnvironment } from './env.validation';

describe('validateEnvironment', () => {
    const valid = {
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/aixel',
        REDIS_URL: 'redis://localhost:6379',
        JWT_ACCESS_SECRET: 'access-secret-that-is-longer-than-32-characters',
        JWT_REFRESH_SECRET: 'refresh-secret-that-is-longer-than-32-characters',
        PORT: '5000',
    };

    it('accepts valid database, redis and secret configuration', () => {
        expect(validateEnvironment(valid)).toBe(valid);
    });

    it('rejects placeholder JWT secrets', () => {
        expect(() => validateEnvironment({
        ...valid,
        JWT_ACCESS_SECRET: 'replace_with_random_secret_at_least_32_chars',
        })).toThrow(/JWT_ACCESS_SECRET/);
    });

    it('rejects non-PostgreSQL database URLs', () => {
        expect(() => validateEnvironment({
        ...valid,
        DATABASE_URL: 'mysql://localhost/aixel',
        })).toThrow(/DATABASE_URL/);
    });

    it('rejects invalid ports', () => {
        expect(() => validateEnvironment({ ...valid, PORT: '70000' })).toThrow(/PORT/);
    });
});
