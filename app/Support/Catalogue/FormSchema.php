<?php

namespace App\Support\Catalogue;

use App\Models\ServiceField;
use Illuminate\Support\Collection;
use InvalidArgumentException;

/**
 * A service order form as plain data, and the rules for answering it.
 *
 * First-version field types (Tier 1 CAT-07): text, number, choice, file, date.
 * A question may depend on one earlier answer (Tier 1 CAT-08): it is shown only
 * when that answer equals a value. Hidden questions are not required and their
 * answers are dropped.
 */
class FormSchema
{
    /**
     * @param  array<int, array<string, mixed>>  $fields
     */
    private function __construct(private readonly array $fields) {}

    /**
     * @param  Collection<int, ServiceField>  $fields  In display order.
     */
    public static function fromFields(Collection $fields): self
    {
        $schema = new self($fields->map(fn (ServiceField $field): array => [
            'key' => $field->key,
            'label' => $field->label,
            'type' => $field->type,
            'required' => (bool) $field->required,
            'help_text' => $field->help_text,
            'options' => $field->options ?? [],
            'config' => $field->config ?? [],
            'show_if' => $field->show_if_field === null ? null : [
                'field' => $field->show_if_field,
                'equals' => (string) $field->show_if_equals,
            ],
        ])->values()->all());

        $schema->assertValid();

        return $schema;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromArray(array $data): self
    {
        return new self($data['fields'] ?? []);
    }

    /**
     * @return array{fields: array<int, array<string, mixed>>}
     */
    public function toArray(): array
    {
        return ['fields' => $this->fields];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function fields(): array
    {
        return $this->fields;
    }

    /**
     * Questions that apply for the given answers.
     *
     * @param  array<string, mixed>  $answers
     * @return array<int, array<string, mixed>>
     */
    public function visibleFields(array $answers): array
    {
        return array_values(array_filter(
            $this->fields,
            fn (array $field): bool => $field['show_if'] === null
                || $this->answerAsString($answers[$field['show_if']['field']] ?? null) === $field['show_if']['equals'],
        ));
    }

    /**
     * Check answers against the form. With `$partial` (a saved draft) missing
     * required answers are not errors; answers that are given must still fit.
     *
     * @param  array<string, mixed>  $answers
     * @return array{answers: array<string, mixed>, errors: array<string, string>}
     */
    public function validate(array $answers, bool $partial = false): array
    {
        $clean = [];
        $errors = [];

        // Visibility is judged on the answers as given, in display order, so a
        // question that is itself hidden cannot reveal a later one.
        $accepted = [];

        foreach ($this->fields as $field) {
            $key = $field['key'];
            $shown = $field['show_if'] === null
                || (array_key_exists($field['show_if']['field'], $accepted)
                    && $this->answerAsString($accepted[$field['show_if']['field']]) === $field['show_if']['equals']);

            if (! $shown) {
                continue;
            }

            $value = $answers[$key] ?? null;

            if ($value === null || $value === '' || $value === []) {
                if ($field['required'] && ! $partial) {
                    $errors[$key] = "{$field['label']} is required.";
                }

                continue;
            }

            $error = $this->check($field, $value);

            if ($error !== null) {
                $errors[$key] = $error;

                continue;
            }

            $accepted[$key] = $value;
            $clean[$key] = $value;
        }

        return ['answers' => $clean, 'errors' => $errors];
    }

    /**
     * @param  array<string, mixed>  $field
     */
    private function check(array $field, mixed $value): ?string
    {
        $label = $field['label'];
        $config = $field['config'];

        switch ($field['type']) {
            case 'text':
                if (! is_string($value)) {
                    return "{$label} must be text.";
                }

                return mb_strlen($value) > (int) ($config['max_length'] ?? 5000)
                    ? "{$label} is too long."
                    : null;

            case 'number':
                if (! is_numeric($value)) {
                    return "{$label} must be a number.";
                }

                if (isset($config['min']) && $value < $config['min']) {
                    return "{$label} must be at least {$config['min']}.";
                }

                return isset($config['max']) && $value > $config['max']
                    ? "{$label} must be at most {$config['max']}."
                    : null;

            case 'choice':
                $allowed = array_column($field['options'], 'value');
                $picked = is_array($value) ? $value : [$value];

                if (is_array($value) && empty($config['multiple'])) {
                    return "{$label} allows one choice only.";
                }

                foreach ($picked as $item) {
                    if (! is_scalar($item) || ! in_array((string) $item, array_map('strval', $allowed), true)) {
                        return "{$label} has an option that is not available.";
                    }
                }

                return null;

            case 'date':
                return is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) === 1
                    && checkdate((int) substr($value, 5, 2), (int) substr($value, 8, 2), (int) substr($value, 0, 4))
                    ? null
                    : "{$label} must be a valid date (YYYY-MM-DD).";

            case 'file':
                // The upload itself is validated where files are received; the
                // answer here is the stored file reference.
                return is_string($value) && $value !== '' ? null : "{$label} needs an uploaded file.";
        }

        return "{$label} has an unknown type.";
    }

    private function answerAsString(mixed $value): ?string
    {
        return is_scalar($value) ? (string) $value : null;
    }

    private function assertValid(): void
    {
        $seen = [];

        foreach ($this->fields as $field) {
            $key = $field['key'];

            if (preg_match('/^[a-z][a-z0-9_]{0,63}$/', $key) !== 1) {
                throw new InvalidArgumentException("Question key [{$key}] must be lowercase letters, digits and underscores.");
            }

            if (isset($seen[$key])) {
                throw new InvalidArgumentException("Question key [{$key}] is used twice.");
            }

            if (! in_array($field['type'], ServiceField::TYPES, true)) {
                throw new InvalidArgumentException("Question [{$key}] has an unknown type [{$field['type']}].");
            }

            if ($field['type'] === 'choice') {
                $values = array_column($field['options'], 'value');

                if ($values === [] || count($values) !== count(array_unique(array_map('strval', $values)))) {
                    throw new InvalidArgumentException("Question [{$key}] needs distinct options.");
                }
            }

            if ($field['show_if'] !== null && ! isset($seen[$field['show_if']['field']])) {
                throw new InvalidArgumentException("Question [{$key}] can only depend on an earlier question.");
            }

            $seen[$key] = true;
        }
    }
}
