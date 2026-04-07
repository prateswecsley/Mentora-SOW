import { BASE_IDENTITY, SPHERE_PROMPTS } from './mentoraPrompts';

describe('mentoraPrompts', () => {
  it('should export a non-empty BASE_IDENTITY string', () => {
    expect(BASE_IDENTITY).toBeDefined();
    expect(typeof BASE_IDENTITY).toBe('string');
    expect(BASE_IDENTITY.trim().length).toBeGreaterThan(0);
  });

  it('should export SPHERE_PROMPTS object with required keys', () => {
    expect(SPHERE_PROMPTS).toBeDefined();
    expect(typeof SPHERE_PROMPTS).toBe('object');

    // Check required keys
    expect(SPHERE_PROMPTS).toHaveProperty('sphere1');
    expect(SPHERE_PROMPTS).toHaveProperty('sphere2');
    expect(SPHERE_PROMPTS).toHaveProperty('sphere3');

    // Check that values are non-empty strings
    expect(typeof SPHERE_PROMPTS.sphere1).toBe('string');
    expect(SPHERE_PROMPTS.sphere1.trim().length).toBeGreaterThan(0);

    expect(typeof SPHERE_PROMPTS.sphere2).toBe('string');
    expect(SPHERE_PROMPTS.sphere2.trim().length).toBeGreaterThan(0);

    expect(typeof SPHERE_PROMPTS.sphere3).toBe('string');
    expect(SPHERE_PROMPTS.sphere3.trim().length).toBeGreaterThan(0);
  });
});
