<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ConvertPortfolioMedia;
use App\Models\Brand;
use App\Models\StagedThumbnail;
use App\Support\Media\PortfolioMediaConverter;
use App\Support\Media\StagedImages;
use Illuminate\Http\JsonResponse;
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

        $staged = StagedImages::ready($request->input('staged_logo'), ConvertPortfolioMedia::BRAND, 'logo');
        unset($validated['logo']);
        $logo = ! $staged && $request->hasFile('logo') ? $this->checkedLogo($request->file('logo')) : null;

        $brand = Brand::create($validated);

        if ($staged) {
            $this->attachStaged($brand, $staged);
        } elseif ($logo) {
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

        $staged = StagedImages::ready($request->input('staged_logo'), ConvertPortfolioMedia::BRAND, 'logo');
        unset($validated['logo']);
        $logo = ! $staged && $request->hasFile('logo') ? $this->checkedLogo($request->file('logo')) : null;

        $brand->update($validated);

        if ($staged) {
            $this->attachStaged($brand, $staged);
        } elseif ($logo) {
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

    /** Picking a logo in the form: kept and queued for conversion at once; saving the form attaches it. */
    public function stageLogo(Request $request): JsonResponse
    {
        return StagedImages::stage($request, ConvertPortfolioMedia::BRAND, 'The logo must be a picture, not a video.', allowSvg: true);
    }

    /** Where one picked logo stands. */
    public function stagedLogoStatus(StagedThumbnail $staged): JsonResponse
    {
        return StagedImages::state($staged);
    }

    private function attachStaged(Brand $brand, StagedThumbnail $staged): void
    {
        StagedImages::attach($brand, $staged, ['path' => 'logo_path', 'status' => 'logo_status', 'error' => 'logo_error', 'source' => 'logo_source', 'prefix' => '/storage/']);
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
