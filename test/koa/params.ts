import 'should';

import { processValidators, validators } from '../../src';

describe('koa.params', () => {
  describe('processValidators', () => {
    it('should return validation errors when an email validator throws on a non-string value', () => {
      // A MongoDB operator object sent where an email string is expected
      // (NoSQL injection probe). validator.js validators (trim, isEmail, ...)
      // call assertString and THROW on non-string input instead of returning
      // false. The exception must not escape processValidators — it must be
      // recorded as a param error so the request answers 422, not 500.
      const target = {
        body: {
          email: { $exists: true },
        },
      };

      const errors = processValidators(
        target,
        [
          {
            key: 'body.email',
            validators: [
              validators.trim(),
              validators.toLowerCase(),
              validators.isEmail(),
            ],
          },
        ],
        target,
      );

      errors.should.be.an.Array().and.not.be.empty();
      errors.should.containDeep([
        {
          path: 'body.email',
          value: { $exists: true },
        },
      ]);
      errors[0].should.have.property('failed');
    });

    it('should still validate non-throwing validators normally', () => {
      const target = {
        body: {
          email: 'Foo@Example.com',
        },
      };

      const errors = processValidators(
        target,
        [
          {
            key: 'body.email',
            validators: [validators.isEmail()],
          },
        ],
        target,
      );

      errors.should.be.empty();
    });

    it('should still record failures returned by non-throwing validators', () => {
      const target = {
        body: {
          email: 'not-an-email',
        },
      };

      const errors = processValidators(
        target,
        [
          {
            key: 'body.email',
            validators: [validators.isEmail()],
          },
        ],
        target,
      );

      errors.should.have.length(1);
      errors[0].path.should.be.equal('body.email');
      errors[0].failed.should.be.equal('isEmail');
    });

    it('should sanitize nested keys whose segments contain dots (escaped-key convention)', () => {
      // The key syntax escapes a dot inside a segment: `body.profiles\.email`
      // means the literal `profiles.email` field name, not two nested paths.
      // Sanitizers like trim/toLowerCase must write back to the SAME value
      // the getter read — currently they receive the raw key and write a
      // phantom `profiles\` key instead.
      const target = {
        body: {
          'profiles.email': '  Foo@Example.com ',
        },
      };

      const errors = processValidators(
        target,
        [
          {
            key: 'body.profiles\\.email',
            validators: [
              validators.trim(),
              validators.toLowerCase(),
              validators.isEmail(),
            ],
          },
        ],
        target,
      );

      errors.should.be.empty();
      target.body['profiles.email'].should.be.equal('foo@example.com');
      // The phantom key must not exist.
      target.body.should.not.have.property('profiles\\');
    });
  });
});
