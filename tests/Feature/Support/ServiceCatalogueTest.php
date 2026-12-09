<?php

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Service;
use Illuminate\Database\QueryException;

function newService(array $overrides = []): Service
{
    return Service::create(array_merge([
        'category_id' => Category::factory()->create()->id,
        'name' => 'Video Editing',
        'slug' => 'video-editing',
    ], $overrides));
}

function addField(Service $service, array $attributes): void
{
    $service->fields()->create(array_merge(['label' => ucfirst($attributes['key']), 'type' => 'text', 'position' => $service->fields()->count()], $attributes));
}

/** A service with: platform (choice), aspect (choice, shown for instagram), seconds (number), brief (text, required). */
function videoService(): Service
{
    $service = newService();
    addField($service, ['key' => 'platform', 'type' => 'choice', 'required' => true, 'options' => [['value' => 'instagram', 'label' => 'Instagram'], ['value' => 'youtube', 'label' => 'YouTube']]]);
    addField($service, ['key' => 'aspect', 'type' => 'choice', 'required' => true, 'options' => [['value' => 'square', 'label' => 'Square'], ['value' => 'vertical', 'label' => 'Vertical']], 'show_if_field' => 'platform', 'show_if_equals' => 'instagram']);
    addField($service, ['key' => 'seconds', 'type' => 'number', 'config' => ['min' => 5, 'max' => 600]]);
    addField($service, ['key' => 'brief', 'type' => 'text', 'required' => true]);

    return $service;
}

it('publishes the draft form as numbered, frozen versions', function () {
    $service = videoService();
    $admin = Admin::factory()->create(['name' => 'Staff One']);

    $first = $service->publishForm($admin);

    addField($service, ['key' => 'deadline', 'type' => 'date']);
    $second = $service->publishForm($admin);

    expect($first->version)->toBe(1)
        ->and($second->version)->toBe(2)
        ->and($first->fresh()->schema['fields'])->toHaveCount(4)
        ->and($second->fresh()->schema['fields'])->toHaveCount(5)
        ->and($first->published_by_name)->toBe('Staff One')
        ->and($service->latestFormVersion()->version)->toBe(2);
});

it('accepts valid answers and returns them cleaned', function () {
    $form = videoService()->publishForm()->form();

    $result = $form->validate(['platform' => 'instagram', 'aspect' => 'square', 'seconds' => '30', 'brief' => 'A launch reel']);

    expect($result['errors'])->toBe([])
        ->and($result['answers'])->toBe(['platform' => 'instagram', 'aspect' => 'square', 'seconds' => '30', 'brief' => 'A launch reel']);
});

it('requires the required questions', function () {
    $form = videoService()->publishForm()->form();

    expect($form->validate([])['errors'])->toHaveKeys(['platform', 'brief']);
});

it('shows a conditional question only when its answer matches', function () {
    $form = videoService()->publishForm()->form();

    $keys = fn (array $answers) => array_column($form->visibleFields($answers), 'key');

    expect($keys(['platform' => 'instagram']))->toContain('aspect')
        ->and($keys(['platform' => 'youtube']))->not->toContain('aspect')
        ->and($keys([]))->not->toContain('aspect');
});

it('does not require a hidden question and drops its answer', function () {
    $form = videoService()->publishForm()->form();

    $result = $form->validate(['platform' => 'youtube', 'aspect' => 'square', 'brief' => 'x']);

    expect($result['errors'])->toBe([])
        ->and($result['answers'])->not->toHaveKey('aspect');
});

it('requires a conditional question once it is shown', function () {
    $form = videoService()->publishForm()->form();

    expect($form->validate(['platform' => 'instagram', 'brief' => 'x'])['errors'])->toHaveKey('aspect');
});

it('rejects values that do not fit the question type', function () {
    $form = videoService()->publishForm()->form();

    $errors = $form->validate(['platform' => 'tiktok', 'seconds' => 'abc', 'brief' => ['not text']])['errors'];

    expect($errors)->toHaveKeys(['platform', 'seconds', 'brief']);

    expect($form->validate(['platform' => 'youtube', 'seconds' => 2, 'brief' => 'x'])['errors'])->toHaveKey('seconds')
        ->and($form->validate(['platform' => 'youtube', 'seconds' => 601, 'brief' => 'x'])['errors'])->toHaveKey('seconds');
});

it('checks dates, files and several choices', function () {
    $service = newService();
    addField($service, ['key' => 'due', 'type' => 'date']);
    addField($service, ['key' => 'logo', 'type' => 'file']);
    addField($service, ['key' => 'extras', 'type' => 'choice', 'config' => ['multiple' => true], 'options' => [['value' => 'subs', 'label' => 'Subtitles'], ['value' => 'music', 'label' => 'Music']]]);
    $form = $service->publishForm()->form();

    expect($form->validate(['due' => '2026-02-30'])['errors'])->toHaveKey('due')
        ->and($form->validate(['due' => '2026-12-30'])['errors'])->toBe([])
        ->and($form->validate(['logo' => ''])['errors'])->toBe([])
        ->and($form->validate(['extras' => ['subs', 'music']])['errors'])->toBe([])
        ->and($form->validate(['extras' => ['subs', 'nope']])['errors'])->toHaveKey('extras')
        ->and($form->validate(['extras' => 'subs'])['errors'])->toBe([]);

    // a single-choice question refuses several values
    $single = newService(['slug' => 'logo']);
    addField($single, ['key' => 'style', 'type' => 'choice', 'options' => [['value' => 'a', 'label' => 'A'], ['value' => 'b', 'label' => 'B']]]);

    expect($single->publishForm()->form()->validate(['style' => ['a', 'b']])['errors'])->toHaveKey('style');
});

it('refuses to publish an invalid form', function (array $fields) {
    $service = newService();
    foreach ($fields as $field) {
        addField($service, $field);
    }

    expect(fn () => $service->publishForm())->toThrow(InvalidArgumentException::class);
    expect($service->formVersions()->count())->toBe(0);
})->with([
    'bad key' => [[['key' => 'Bad Key']]],
    'unknown type' => [[['key' => 'a', 'type' => 'video']]],
    'choice without options' => [[['key' => 'a', 'type' => 'choice']]],
    'duplicate option values' => [[['key' => 'a', 'type' => 'choice', 'options' => [['value' => 'x', 'label' => 'X'], ['value' => 'x', 'label' => 'Y']]]]],
    'depends on a later question' => [[['key' => 'a', 'show_if_field' => 'b', 'show_if_equals' => '1'], ['key' => 'b']]],
    'depends on an unknown question' => [[['key' => 'a', 'show_if_field' => 'zzz', 'show_if_equals' => '1']]],
]);

it('lets a question be shown by a hidden parent only through the visible chain', function () {
    $service = newService();
    addField($service, ['key' => 'platform', 'type' => 'choice', 'options' => [['value' => 'ig', 'label' => 'IG'], ['value' => 'yt', 'label' => 'YT']]]);
    addField($service, ['key' => 'mid', 'type' => 'choice', 'show_if_field' => 'platform', 'show_if_equals' => 'ig', 'options' => [['value' => 'on', 'label' => 'On']]]);
    addField($service, ['key' => 'leaf', 'required' => true, 'show_if_field' => 'mid', 'show_if_equals' => 'on']);
    $form = $service->publishForm()->form();

    // platform=yt hides "mid", so a submitted mid=on must not reveal "leaf"
    expect($form->validate(['platform' => 'yt', 'mid' => 'on'])['errors'])->toBe([])
        ->and($form->validate(['platform' => 'ig', 'mid' => 'on'])['errors'])->toHaveKey('leaf');
});

it('keeps one service slug per category', function () {
    $service = newService();

    expect(fn () => newService(['category_id' => $service->category_id]))->toThrow(QueryException::class);
});

it('records service changes in the audit trail and soft deletes', function () {
    $service = newService();
    $service->update(['name' => 'Video Production']);
    $service->delete();

    $actions = AuditLog::on('pgsql')->where('auditable_id', $service->id)->oldest('occurred_at')->pluck('action')->all();

    expect($actions)->toBe(['created', 'updated', 'deleted'])
        ->and(Service::withTrashed()->count())->toBe(1)
        ->and(Service::count())->toBe(0);
});
