<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ConvertPortfolioMedia;
use App\Models\Brand;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class BrandController extends Controller
{
    public function index(Request $request)
    {
        $search = trim((string) $request->query('search', ''));
        $like = '%'.addcslashes($search, '\\%_').'%';

        return Inertia::render('Admin/Brand/Index', [
            'search' => $search,
            // the search box: brand name
            'brands' => Brand::query()
                ->when($search !== '', fn ($query) => $query->where('name', 'ilike', $like))
                ->orderBy('created_at', 'desc')
                ->paginate(10)
                ->withQueryString(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:brands,name',
            'logo' => ['nullable', 'file'],
        ]);

        unset($validated['logo']);
        $logo = $request->hasFile('logo') ? $this->checkedLogo($request->file('logo')) : null;

        $brand = Brand::create($validated);

        if ($logo) {
            $this->convertLogo($brand, $logo);
        }

        Cache::forget('home.brands');
        Cache::forget(Brand::NEW_HOME_CACHE_KEY);

        return back()->with('success', 'Brand added successfully.');
    }

    public function update(Request $request, Brand $brand)
    {
        // Inertia sends multipart/form-data as POST with _method=PUT
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:brands,name,'.$brand->id,
            'logo' => ['nullable', 'file'],
        ]);

        unset($validated['logo']);
        $logo = $request->hasFile('logo') ? $this->checkedLogo($request->file('logo')) : null;

        $brand->update($validated);

        // (the old logo is deleted when the new one is Ready)
        if ($logo) {
            $this->convertLogo($brand, $logo);
        }

        Cache::forget('home.brands');
        Cache::forget(Brand::NEW_HOME_CACHE_KEY);

        return back()->with('success', 'Brand updated successfully.');
    }

    public function destroy(Brand $brand)
    {
        if ($brand->logo_path) {
            $oldPath = str_replace('/storage/', '', $brand->logo_path);
            Storage::disk('public')->delete($oldPath);
        }

        // (an upload still waiting to be converted)
        if ($brand->logo_source) {
            Storage::disk('local')->delete($brand->logo_source);
        }

        $brand->delete();

        Cache::forget('home.brands');
        Cache::forget(Brand::NEW_HOME_CACHE_KEY);

        return back()->with('success', 'Brand deleted successfully.');
    }

    /** The logo must be a picture (SVG too, as before); anything else is refused. */
    private function checkedLogo(UploadedFile $file): UploadedFile
    {
        if (PortfolioMediaConverter::kindOf($file, 'logo', allowSvg: true) !== PortfolioMediaConverter::IMAGE) {
            throw ValidationException::withMessages(['logo' => 'The logo must be a picture, not a video.']);
        }

        return $file;
    }

    /** Keeps the upload and queues its conversion; the old logo stays until the new one is Ready. */
    private function convertLogo(Brand $brand, UploadedFile $file): void
    {
        // (a replaced upload that is still waiting is no longer needed)
        if ($brand->logo_source) {
            Storage::disk('local')->delete($brand->logo_source);
        }

        $source = PortfolioMediaConverter::keepUpload($file);
        $brand->update(['logo_status' => 'processing', 'logo_error' => null, 'logo_source' => $source]);

        ConvertPortfolioMedia::dispatch(ConvertPortfolioMedia::BRAND, $brand->id, $source)->afterCommit();
    }
}
