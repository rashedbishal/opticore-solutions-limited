<?php

use App\Models\Admin;

beforeEach(function () {
    $this->mother = Admin::factory()->create(['is_super_admin' => true]);
});

it('says what is missing when the title or message holds only spaces', function () {
    $this->actingAs($this->mother, 'admin')
        ->post(route('admin.announcements.store'), ['title' => '   ', 'body' => "  \n ", 'audience' => 'all'])
        ->assertSessionHasErrors(['title' => 'Write a title.', 'body' => 'Write a message.']);
});

it('says who is missing when a department or a list of people is needed', function () {
    $this->actingAs($this->mother, 'admin')
        ->post(route('admin.announcements.store'), ['title' => 'Hello', 'body' => 'World', 'audience' => 'department'])
        ->assertSessionHasErrors(['audience' => 'Choose who should get this.']);

    $this->actingAs($this->mother, 'admin')
        ->post(route('admin.announcements.store'), ['title' => 'Hello', 'body' => 'World', 'audience' => 'people'])
        ->assertSessionHasErrors(['audience' => 'Choose who should get this.']);
});

it('sends a normal announcement', function () {
    $this->actingAs($this->mother, 'admin')
        ->post(route('admin.announcements.store'), ['title' => 'Hello', 'body' => 'World', 'audience' => 'all', 'track_reads' => true])
        ->assertSessionHasNoErrors()->assertSessionHas('success');
});
