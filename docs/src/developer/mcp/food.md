---
title: Food Management Tool
description: Comprehensive tool for tracking and managing dietary intake.
---

# Food Management Tool (`sparky_manage_food`)

The `sparky_manage_food` tool is the primary interface for all nutrition tracking and management within SparkyFitness. It allows users and AI agents to search for food, log meals, create custom food items, and manage their daily food diary.

**Tool Name:** `sparky_manage_food`

**Description:** Primary tool for nutrition tracking. Use this to search for food, log meals, create custom food items, and manage your daily diary. Supports multi-turn conversations where you provide details one by one.

## Actions

The `sparky_manage_food` tool supports the following actions:

### `search_food`

- **Description:** Search for existing food items in the database. Each result says how often and when the user last logged it in the last 90 days, ending on the same today the logging actions use. Only the active profile's own entries count.
- **Parameters:**
  - `food_name` (string): The name of the food item to search for.
  - `search_type` (enum: "exact", "broad"): The type of search to perform.
  - `sort` (enum, optional): `auto` (default) lists close name matches (exact, prefix, whole word) the user logged in the window first, most logged first, then the other matches. `relevance` orders by name match only, `most_used` and `recent` by how often and how lately the user logged the food, `name` A to Z.
  - `used_only` (boolean, optional): `true` returns only foods logged in the window.
  - `limit` (number, optional): Maximum results to return, 1-50 (default 20).
  - `offset` (number, optional): Number of results to skip (default 0).
- With `sort: "auto"`, when only some matches were logged, the reply starts with a line such as "3 of 12 matches were logged in the last 90 days; prefer those unless the user names another."
- `sparky_search_foods` takes the same `sort` and `used_only` and returns `times_used` and `last_used` on every food (0 and null when not logged), plus `usage_window_days` and `used_count` (matches logged in the window) next to `total_count`.
- An exact search with `used_only` that finds nothing says no food of that name was logged lately, instead of listing close matches.

### `lookup_food_nutrition`

- **Description:** Looks up a food's nutrition before it is created or logged. Unless `provider_type` names a source, it searches SparkyFitness's own database first (an exact name, then a partial one) and then the user's active external food providers, their default one first (OpenFoodFacts is always included). The reply gives the best match (serving size, energy, macros, the available serving units, and its `ID` when the food is already saved or its `External ID` when it came from a provider) and up to five alternatives. For a provider match it adds a note with a ready-to-copy `log_external_food` call. When no verified match exists it says so and does not invent values.
- **Parameters:**
  - `food_name` (string): The food to look up (1-200 characters).
  - `provider_type` (string, optional): Search only this source and skip the cascade: `internal` for SparkyFitness's own database, or an external provider such as `usda`, `openfoodfacts` or `yazio`. With `internal`, a miss ends the search.
- **USDA names:** With `provider_type: "usda"`, send a name unchanged when it has only letters, numbers, spaces, commas, periods, apostrophes and `%`, and no `AND`, `OR` or `NOT` in capitals. Otherwise wrap the whole name in double quotes and write any `"` inside it as `\"`, because USDA reads those characters and words as search syntax.

### `list_frequent_foods`

- **Description:** The saved foods the user logged most, with counts and the last date (Quick Add foods are not listed).
- **Parameters:**
  - `days` (number, optional): How many days back to count, ending today (1-365, default 90).
  - `limit`, `offset` (number, optional): Paging.

### `find_duplicate_foods`

- **Description:** Read-only. Groups the user's own foods that share a name and brand once case, spaces and punctuation are ignored, with the default serving's nutrition and how often each was logged (all time). Lists up to 200 foods, in whole groups, and says so when there are more.
- **Parameters:**
  - `food_name` (string, optional): Only list groups where a food's name, or brand and name, contain this text (case, spaces and punctuation ignored).

### `merge_foods`

- **Description:** Folds duplicate foods into one, in one transaction. The removed foods' serving variants move to the kept food (not as its default). Diary entries, meal template items, meal plans, meal plan templates, favorites, recipe import mappings, water containers and food action tags that point at a removed food point at the kept one. The removed foods are then deleted. If the kept food has no barcode it takes one from a removed food; if it has no default serving, a removed food's default serving becomes its default.
- **Parameters:**
  - `keep_food_id` (string): UUID of the food to keep.
  - `remove_food_ids` (string[]): UUIDs of the duplicates, 1 to 20. A comma-separated or JSON array string is accepted.
- **Limits:** Only the user's own foods that are not shared publicly; the kept food cannot be a Quick Add food. Not available in a family member's account, and refused with `FORBIDDEN` when another account (a family member) uses a removed food in their own account (logged, planned, saved or on an action tag); nothing is merged then. Runs under the user's row-level security. Logged diary entries keep their stored name and nutrition. Notes, photos and provider links of the removed foods are not carried over, and their servings move as they are, so identical servings can end up side by side. If another request is changing the same foods, it fails with `BUSY` and changes nothing. There is no undo; the in-app chat asks for approval before running it.

### `list_meal_types`

- **Description:** Lists the built-in and custom meal types available to the user, including each type's `id`, `name`, and `sort_order`.

### `log_food`

- **Description:** Logs a food item that is already in the database to your daily diary.
- **Parameters:**
  - `food_name` (string, optional): The name of the food item. Required when `food_id` is omitted.
  - `food_id` (string, optional): UUID of the food item (if known). Never a lookup result's External ID.
  - `variant_id` (string, optional): UUID of the food variant (if known).
  - `quantity` (number, optional): The amount consumed. Defaults to 1.
  - `unit` (string, optional): The unit of measurement (e.g., 'g', 'piece', 'serving'). Defaults to the food's serving unit.
  - `meal_type_id` (string, optional): UUID of a built-in or custom meal type.
  - `meal_type` (string, optional): Backwards-compatible built-in fallback (e.g., 'breakfast', 'lunch', 'dinner', 'snacks').
  - `entry_date` (string, YYYY-MM-DD, optional): The date of the record. Defaults to today.
  - `entry_time` (string, optional): Time of day in 24-hour `HH:MM` format. When omitted, an entry for today gets the current time in the user's timezone, and an entry for another day gets the meal type's default time if it has one.
  - `is_quick_food` (boolean, optional, default `false`): Quick Add, as on `create_food`. It only applies to a newly created food, so here the existing food stays in the food list and the reply says Quick Add was not applied.
- **Meal Type Precedence:** Provide at least one of `meal_type_id` or `meal_type`. When both are supplied, `meal_type_id` takes precedence.
- **Unknown Foods:** `log_food` works only for foods already in the database. When no food has that exact name it logs nothing. It lists up to five close matches with their `food_id`, to confirm with the user, or, when there are none, points to `lookup_food_nutrition`. Log a provider match with `log_external_food`, and use `create_food` only when no provider has the food.

### `log_external_food`

- **Description:** The preferred way to log a match that `lookup_food_nutrition` returned from an external provider (USDA, OpenFoodFacts, Yazio, ...). The server re-fetches the provider result, saves the food with the provider's full nutrition, and logs it in one call. Prefer this over re-typing provider values into `create_food`; use `create_food` only when no provider has the food.
- **Parameters:**
  - `food_name` (string): The food name exactly as it appeared in the `lookup_food_nutrition` result.
  - `external_id` (string, optional): The result's External ID, pinning the exact provider item. Never pass this as `food_id`.
  - `provider_type` (string, optional): The provider the match came from.
  - `quantity` (number, optional): Servings consumed; defaults to 1.
  - `unit` (string, optional): Unit of measurement; defaults to `serving`.
  - `meal_type_id` (string, optional): UUID of a built-in or custom meal type.
  - `meal_type` (string, optional): Backwards-compatible built-in fallback.
  - `entry_date` (string, optional): `YYYY-MM-DD`; defaults to today.
  - `entry_time` (string, optional): Time for the entry.
  - `is_quick_food` (boolean, optional, default `false`): **Quick Add**, with the same meaning as on `create_food` below. Because this action is the one most provider matches take, Quick Add is usually applied here rather than on `create_food` — set the flag on whichever action you were already going to use rather than switching to `create_food`, which would trade verified provider nutrition for an estimate. If the food is already in the user's food list, the existing food is left visible and the confirmation says Quick Add was not applied; an existing food is never retroactively hidden.
- **Meal Type Requirement:** Provide at least one of `meal_type_id` or `meal_type`.
- **No provider match:** The tool returns a validation error containing a ready-to-copy `create_food` example. That example preserves both the meal selector and `is_quick_food` when they were supplied.

### `create_food`

- **Description:** Creates a new custom food item in the database with its nutritional information.
- **Parameters:** (all nutrition fields are flat, not nested under a `macros` object)
  - `food_name` (string): The name of the new food item.
  - `brand` (string, optional): The brand name of the food.
  - `calories` (number), `protein` (number), `carbs` (number), `fat` (number): required core macros.
  - `saturated_fat`, `polyunsaturated_fat`, `monounsaturated_fat`, `trans_fat`, `cholesterol`, `sodium`, `potassium`, `fiber`, `sugar`, `vitamin_a`, `vitamin_c`, `calcium`, `iron` (number, optional): micronutrients.
  - `gi` (string, optional, enum: "None", "Very Low", "Low", "Medium", "High", "Very High")
  - `quantity` (number, optional): The default serving size value.
  - `unit` (string, optional): The default serving size unit.
  - `meal_type_id` (string, optional): UUID of a built-in or custom meal type for automatic logging.
  - `meal_type` (string, optional): Backwards-compatible built-in fallback for automatic logging.
  - `entry_date` (string, optional): `YYYY-MM-DD` date for the automatic log; defaults to today.
  - `entry_time` (string, optional): Time for the automatic log.
  - `is_quick_food` (boolean, optional, default `false`): **Quick Add** — mirrors the web and mobile "Quick Add (don't save to my food list for future use)" checkbox. The food is logged to the diary but excluded from food search, favorites, recents, and the food list (`foods.is_quick_food = true`). Set it only when the user explicitly asks; because a quick food is hidden from every discovery query, the call must also supply `meal_type_id` (or `meal_type`), otherwise it is rejected with a validation error. The same flag exists on `log_external_food`, which is where most provider-backed foods are logged.
- **Returns:** a confirmation ending in `food_id`, `variant_id` (when the food has one) and `entry_id` (when the food was also logged). If the user already has a food with the same barcode, that food is reused and its IDs are returned.

### `set_food_barcode`

- **Description:** Sets the barcode of one of the user's own foods. Only the food's product data changes; its variants and diary history are left alone.
- **Parameters:**
  - `food_id` (string): UUID of the food.
  - `barcode` (string): 8 to 14 digits. It is kept as a string so leading zeros survive.

### `update_food`

- **Description:** Renames one of the user's own foods or sets its brand. The food's ID, variants and diary entries stay as they are, and past diary entries keep the name they were logged with.
- **Parameters:**
  - `food_id` (string, optional): UUID of the food.
  - `food_name` (string, optional): The food's current name, as an alternative to `food_id`. If more than one of the user's foods has that name, nothing changes and the matches are listed.
  - `new_name` (string, optional): The new name.
  - `brand` (string, optional): The new brand.
- **Requirement:** Provide `food_id` or `food_name`, and at least one of `new_name` or `brand`. A new name that another of the user's foods already has is refused. A food the user does not own, such as a shared or public one, cannot be changed.

### `update_food_variant`

- **Description:** Updates the serving or nutrition of an existing variant of one of the user's own foods, without deleting the food. Use it to correct a variant or to add `caffeine_mg`, `alcohol_g` or `water_ml` to a drink. Diary entries that are already logged keep their stored nutrition unless `update_existing_entries` is `true`.
- **Parameters:**
  - `food_id` (string, optional): UUID of the food, from `search_food`. Its default variant is updated unless `variant_id` is given.
  - `variant_id` (string, optional): UUID of the variant to update.
  - `serving_size` (number, optional): The serving size the nutrition values are for.
  - `serving_unit` (string, optional): The unit of that serving.
  - `calories` (number, optional): Energy in kcal.
  - `protein`, `carbs`, `fat`, `saturated_fat`, `polyunsaturated_fat`, `monounsaturated_fat`, `trans_fat`, `fiber`, `sugar` (number, optional): Grams.
  - `cholesterol`, `sodium`, `potassium` (number, optional): Milligrams.
  - `vitamin_a`, `vitamin_c`, `calcium`, `iron` (number, optional): Percent of the daily value.
  - `caffeine_mg` (number, optional): Caffeine in mg per `serving_size`.
  - `alcohol_g` (number, optional): Pure alcohol in grams per `serving_size`. Informational only; it is never added to calories.
  - `water_ml` (number, optional): Water in ml per `serving_size`. Leave it out for a food that is logged in a volume unit, because that volume already counts as water.
  - `gi` (string, optional, enum: "None", "Very Low", "Low", "Medium", "High", "Very High"): Glycemic index class.
  - `update_existing_entries` (boolean, optional, default `false`): Also overwrite the active account's diary entries that were logged against this variant, on any date: the serving and nutrients, plus the parent food's name, brand and photos. A quantity is kept when the unit is unchanged. When the unit changes it is converted (g to oz) or, for units that do not convert (g to piece), the serving count is kept. An entry whose unit changes is left as it was when its quantity is unknown, or when the units do not convert and the old or new serving size is unknown. **There is no undo.**
- **Requirement:** Provide `food_id` or `variant_id`, and at least one field to change. All numbers are 0 or more.

### `set_food_notes`

- **Description:** Sets or clears the markdown reference note on one of the user's own foods, for example how the user orders or prepares it, or a recipe. The note replaces any existing one, so when adding to a note, read the food first and send the merged text.
- **Parameters:**
  - `food_id` (string, optional): UUID of the food.
  - `food_name` (string, optional): The food's name, as an alternative to `food_id`.
  - `notes` (string): The markdown note, up to 4000 characters. An empty string clears the note.
- **Requirement:** Provide `food_id` or `food_name`. A food the user does not own, such as a shared or public one, cannot be edited and returns `FORBIDDEN`.

### `delete_food`

- **Description:** Deletes a food and its variants from the user's food library. Logged diary entries are kept. If other accounts still use the food, it is hidden (marked as a quick food) instead of deleted, and the reply says so.
- **Parameters:**
  - `food_id` (string, optional): UUID of the food.
  - `food_name` (string, optional): The food's name, as an alternative to `food_id`.
- **Requirement:** Provide `food_id` or `food_name`. Only the user's own foods can be deleted.

### `search_meal`

- **Description:** Search for existing meal templates.
- **Parameters:**
  - `meal_name` (string): The name of the meal template to search for.

### `log_meal`

- **Description:** Logs a predefined meal template to your daily diary.
- **Parameters:**
  - `meal_id` (string, optional): UUID of the meal template (if known).
  - `meal_name` (string, optional): Name of the meal template (alternative to ID).
  - `meal_type_id` (string, optional): UUID of a built-in or custom meal type.
  - `meal_type` (string, optional): Backwards-compatible built-in fallback (e.g., 'breakfast', 'lunch', 'dinner', 'snacks').
  - `entry_date` (string, YYYY-MM-DD): The date of the record.
  - `quantity` (number, optional): Multiplier for the meal template.
  - `unit` (string, optional): Unit for the meal template multiplier.
- **Meal Type Requirement:** Provide at least one of `meal_type_id` or `meal_type`. When both are supplied, `meal_type_id` takes precedence.

### `list_diary`

- **Description:** Retrieves all logged food and meal entries for a specific date.
- **Parameters:**
  - `entry_date` (string, YYYY-MM-DD, optional): The date to retrieve the diary for. Defaults to today.

### `delete_entry`

- **Description:** Deletes one food or meal entry from the diary. Pass `entry_id` when you have it; otherwise `food_name` is looked up in the diary for `entry_date`. A name that matches more than one entry deletes nothing and returns the candidates with their IDs.
- **Parameters:**
  - `entry_id` (string, optional): UUID of the entry to delete.
  - `entry_type` (enum: "food_entry", "food_entry_meal", optional): The type of entry. Defaults to `food_entry`.
  - `food_name` (string, optional): The entry's food name, as an alternative to `entry_id`. It finds food entries only, so use `entry_id` for a `food_entry_meal`.
  - `entry_date` (string, YYYY-MM-DD, optional): The diary date `food_name` is looked up on. Defaults to today.
  - `meal_type_id`, `meal_type` (string, optional): Narrow the lookup when the same food appears in several meals.
- **Requirement:** Provide `entry_id` or `food_name`.

### `update_entry`

- **Description:** Updates the quantity, unit, or meal type of an existing food or meal entry.
- **Parameters:**
  - `entry_id` (string): UUID of the entry to update.
  - `entry_type` (enum: "food_entry", "food_entry_meal"): The type of entry.
  - `quantity` (number, optional): The new amount.
  - `unit` (string, optional): The new unit of measurement.
  - `meal_type_id` (string, optional): UUID of the new built-in or custom meal type.
  - `meal_type` (string, optional): Backwards-compatible built-in fallback (e.g., 'breakfast', 'lunch', 'dinner', 'snacks').
- **Requirement:** Provide at least one mutable field (`quantity`, `unit`, `meal_type_id`, or `meal_type`). When both meal type selectors are supplied, `meal_type_id` takes precedence.

### `copy_from_yesterday`

- **Description:** Copies food entries from a source date (defaults to yesterday) to a target date (defaults to today). With a meal type only that meal is copied; without one, every meal is.
- **Parameters:**
  - `target_date` (string, YYYY-MM-DD, optional): The date to copy entries to.
  - `source_date` (string, YYYY-MM-DD, optional): The date to copy entries from.
  - `meal_type_id` (string, optional): UUID of a built-in or custom meal type.
  - `meal_type` (string, optional): Backwards-compatible built-in fallback (e.g., 'breakfast', 'lunch', 'dinner', 'snacks').
- **Meal Type Precedence:** When both are supplied, `meal_type_id` takes precedence.

### `save_as_meal_template`

- **Action Requirement:** This action cannot be inferred unambiguously. Always provide `action: "save_as_meal_template".`
- **Description:** Saves a set of food entries from a specific date and meal type as a new reusable meal template.
- **Parameters:**
  - `entry_date` (string, YYYY-MM-DD): The date from which to save entries.
  - `meal_type_id` (string, optional): UUID of a built-in or custom meal type.
  - `meal_type` (string, optional): Backwards-compatible built-in fallback (e.g., 'breakfast', 'lunch', 'dinner', 'snacks').
  - `meal_name` (string): The name for the new meal template.
  - `description` (string, optional): A description for the meal template.
  - `notes` (string, optional): A markdown reference note for the template, such as a recipe or preparation steps. Set it only when the user supplied one.
- **Meal Type Requirement:** Provide at least one of `meal_type_id` or `meal_type`. When both are supplied, `meal_type_id` takes precedence.

### `log_water`

- **Description:** Adds a water entry to the diary for a date. The day's water total is recalculated from all of its entries.
- **Parameters:**
  - `amount_ml` (number): The amount of water in milliliters (0 or more).
  - `entry_date` (string, YYYY-MM-DD): The date to log the water for.

### `get_nutritional_summary`

- **Description:** Returns the user's nutrition totals for each day in a date range that has entries: calories (in the user's energy unit, kcal or kJ), protein, carbs, fat, fiber, sugar and sodium, plus saturated fat, cholesterol and potassium when any of them is recorded. A day that carries a nutrition warning shows it.
- **Parameters:**
  - `start_date` (string, YYYY-MM-DD): The first day of the range.
  - `end_date` (string, YYYY-MM-DD): The last day of the range.

### `get_water_history`

- **Description:** Returns the water the user logged on each day, oldest first, in their water display unit (ml or oz). When the _Count water from food toward your intake_ setting is on and both dates are given, water from logged foods is included, so the totals match the diary.
- **Parameters:**
  - `start_date` (string, YYYY-MM-DD, optional): The first day of the range.
  - `end_date` (string, YYYY-MM-DD, optional): The last day of the range. Either date can be left out for an open-ended range; leave both out for every day with water entries.
