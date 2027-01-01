<?php

beforeEach(fn () => config(['app.url' => 'https://example.test']));

it('sends a www visitor to the main address, keeping the path and query', function () {
    $this->get('https://www.example.test/services/web?a=1&b=2')
        ->assertStatus(301)
        ->assertRedirect('https://example.test/services/web?a=1&b=2');
});

it('does not redirect the main address', function () {
    $this->get('https://example.test/up')->assertOk();
});

it('does not redirect a post, so form and gateway callbacks arrive', function () {
    expect($this->post('https://www.example.test/csp-report', [])->status())->not->toBe(301);
});
