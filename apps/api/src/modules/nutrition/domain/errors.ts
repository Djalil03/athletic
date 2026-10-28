import { DomainError, type FieldError } from '../../../shared/kernel/index.js';

/** details: FieldError[] — the questionnaire cannot be saved. */
export class InvalidProfileError extends DomainError {
  readonly kind = 'invalid';
  constructor(errors: FieldError[]) {
    super('invalid_profile', errors);
  }
}

/** No nutrition profile yet: the questionnaire first (SPEC nutrition 4). */
export class ProfileRequiredError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('profile_required');
  }
}

/** No body weight on or before the day: the targets need one (SPEC nutrition 8). */
export class WeightRequiredError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('weight_required');
  }
}

/** details: FieldError[] — the own food cannot be saved (core validateFood). */
export class InvalidFoodError extends DomainError {
  readonly kind = 'invalid';
  constructor(errors: FieldError[]) {
    super('invalid_food', errors);
  }
}

/**
 * No such food, someone else's own one, or hidden from the search and the card. By barcode:
 * details.offFound says whether Open Food Facts has the product (but without its nutrients), and
 * details.name what it is called there — the own food starts from it (044).
 */
export class FoodNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor(details?: { offFound: boolean; name?: string | null }) {
    super('food_not_found', details);
  }
}

/** Not a barcode: 8 to 14 digits. */
export class InvalidBarcodeError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('invalid_barcode');
  }
}

/** The server's budget of Open Food Facts requests is spent, or it did not answer. */
export class TryLaterError extends DomainError {
  readonly kind = 'tooMany';
  constructor() {
    super('try_later');
  }
}

/** A page cursor the server did not hand out. */
export class InvalidCursorError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('invalid_cursor');
  }
}

/** Not a positive number of grams, an unknown measure of the food, or not in halves. */
export class InvalidAmountError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('invalid_amount');
  }
}

/** Over 3 kg in one entry: «Точно {n} г?» — send it again with confirm (SPEC nutrition 8). */
export class AmountTooLargeError extends DomainError {
  readonly kind = 'invalid';
  constructor(grams: number) {
    super('amount_too_large', { grams });
  }
}

/** More than 8 meals shown (SPEC nutrition decision 2). */
export class TooManyMealsError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('too_many_meals');
  }
}

/** details: FieldError[] — a meal without a name, an unknown one, none at all. */
export class InvalidMealsError extends DomainError {
  readonly kind = 'invalid';
  constructor(errors: FieldError[]) {
    super('invalid_meals', errors);
  }
}

/** A local date outside what the diary takes: entries up to tomorrow (as workouts, 007). */
export class DateOutOfRangeError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('date_out_of_range');
  }
}

/** No such entry, or someone else's. */
export class EntryNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('entry_not_found');
  }
}

/** localTime is not HH:MM (task 057). */
export class InvalidTimeError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('invalid_time');
  }
}

/** The phrase is empty or longer than 300 characters (task 055). */
export class InvalidTextError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('invalid_text');
  }
}

/** No such pin of the athlete (task 054). */
export class PinNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('pin_not_found');
  }
}

/** No such meal of the athlete (or a hidden one) to write into. */
export class MealNotFoundError extends DomainError {
  readonly kind = 'notFound';
  constructor() {
    super('meal_not_found');
  }
}

/** The clientId was used for another entry. */
export class ClientIdReusedError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('client_id_reused');
  }
}

/** A day copied onto itself. */
export class CopySameDayError extends DomainError {
  readonly kind = 'invalid';
  constructor() {
    super('copy_same_day');
  }
}

/** The diary points at it: it can only be hidden (task 045). details: { entries }. */
export class FoodInUseError extends DomainError {
  readonly kind = 'conflict';
  constructor(entries: number) {
    super('food_in_use', { entries });
  }
}

/** Only an athlete's own food goes into the shared base (task 045). */
export class NotAUserFoodError extends DomainError {
  readonly kind = 'conflict';
  constructor() {
    super('not_a_user_food');
  }
}
