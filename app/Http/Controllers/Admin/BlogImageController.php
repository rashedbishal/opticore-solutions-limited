<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Blog\BlogContent;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** The editor's picture upload: the picture is converted at once and stays temporary until its post is saved. */
class BlogImageController extends Controller
{
    public function store(Request $request, BlogContent $content): JsonResponse
    {
        $request->validate(['image' => ['required', 'file', 'max:5120']], [
            'image.max' => 'The picture is too big: at most 5 MB.',
            'image.required' => 'Choose a picture to upload.',
        ]);

        $file = $request->file('image');

        if (PortfolioMediaConverter::kindOf($file, 'image') !== PortfolioMediaConverter::IMAGE) {
            throw ValidationException::withMessages(['image' => 'Upload a picture (any picture format except SVG).']);
        }

        $image = $content->store($file, $request->user('admin')?->id);

        return response()->json(['id' => $image->id, 'url' => BlogContent::url($image)]);
    }
}
