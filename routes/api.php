<?php

use App\Http\Controllers\Admin\Leads\LeadCallController;
use App\Http\Controllers\Api\CallingAppController;
use App\Http\Controllers\Api\LeadWebhookController;
use App\Http\Controllers\Api\V1\ClientApiController;
use App\Http\Controllers\Api\V1\StaffApiController;
use App\Http\Middleware\EnforceEmergencyControls;
use Illuminate\Support\Facades\Route;

/*
| Lead Management webhooks from Meta. Stateless (no session/CSRF); POSTs
| are signature-checked and rate limited per source IP.
*/
Route::prefix('webhook')->name('api.webhook.')->middleware('throttle:lead-webhooks')->group(function () {
    Route::get('facebook', [LeadWebhookController::class, 'verifyFacebook'])->name('facebook.verify');
    Route::post('facebook', [LeadWebhookController::class, 'facebook'])->name('facebook')
        ->middleware('verify.meta.signature:facebook_messenger,facebook_lead_ads');

    Route::get('instagram', [LeadWebhookController::class, 'verifyInstagram'])->name('instagram.verify');
    Route::post('instagram', [LeadWebhookController::class, 'instagram'])->name('instagram')
        ->middleware('verify.meta.signature:instagram');

    Route::get('whatsapp', [LeadWebhookController::class, 'verifyWhatsapp'])->name('whatsapp.verify');
    Route::post('whatsapp', [LeadWebhookController::class, 'whatsapp'])->name('whatsapp')
        ->middleware('verify.meta.signature:whatsapp');
});

/*
| The "Opticore WhatsApp Calling" phone app. Same paths and shapes as
| OptiFin's, so one app works with both. After pairing, the app's token is
| bridged onto the `admin` guard and every call action runs the browser's
| own controller.
*/
Route::prefix('calling-app')->name('api.calling-app.')->group(function () {
    Route::post('pair', [CallingAppController::class, 'pair'])->middleware('throttle:calling-app-pair')->name('pair');

    Route::middleware(['auth:sanctum', 'calling-app.device'])->group(function () {
        Route::get('me', [CallingAppController::class, 'me'])->name('me');
        Route::post('heartbeat', [CallingAppController::class, 'heartbeat'])->name('heartbeat');
        Route::post('unpair', [CallingAppController::class, 'unpair'])->name('unpair');
        Route::post('push-token', [CallingAppController::class, 'pushToken'])->name('push-token');
        Route::get('latest-version', [CallingAppController::class, 'latestVersion'])->name('latest-version');

        Route::middleware('throttle:lead-call-actions')->group(function () {
            Route::get('calls/active', [LeadCallController::class, 'activeForApp'])->name('calls.active');
            Route::post('leads/{lead}/calls/outbound', [LeadCallController::class, 'call'])->whereUlid('lead')->name('calls.outbound');

            Route::prefix('calls/{call}')->name('calls.')->whereUlid('call')->group(function () {
                Route::post('claim', [LeadCallController::class, 'claim'])->name('claim');
                Route::post('answer', [LeadCallController::class, 'answer'])->name('answer');
                Route::post('accept', [LeadCallController::class, 'accept'])->name('accept');
                Route::post('reject', [LeadCallController::class, 'reject'])->name('reject');
                Route::post('hangup', [LeadCallController::class, 'hangup'])->name('hangup');
                Route::post('cancel-outbound', [LeadCallController::class, 'cancel'])->name('cancel-outbound');
                Route::get('outbound-answer', [LeadCallController::class, 'outboundAnswer'])->name('outbound-answer');
                Route::post('outbound-connected', [LeadCallController::class, 'outboundConnected'])->name('outbound-connected');
            });
        });
    });
});

/*
| Client API, version 1 (ARC-05): read-only, personal tokens, the same company
| isolation as the website. New versions go beside it as /v2, never over it.
*/
Route::prefix('v1')->name('api.v1.')->group(function () {
    Route::post('token', [ClientApiController::class, 'token'])->middleware('throttle:10,1')->name('token');

    Route::middleware(['auth:sanctum', 'client.api', EnforceEmergencyControls::class, 'throttle:120,1'])->group(function () {
        Route::delete('token', [ClientApiController::class, 'revoke'])->name('token.revoke');
        Route::get('me', [ClientApiController::class, 'me'])->name('me');
        Route::get('order-requests', [ClientApiController::class, 'orderRequests'])->name('order-requests');
        Route::get('quotations', [ClientApiController::class, 'quotations'])->name('quotations');
        Route::get('invoices', [ClientApiController::class, 'invoices'])->name('invoices');
        Route::get('projects', [ClientApiController::class, 'projects'])->name('projects');
        Route::get('services', [ClientApiController::class, 'services'])->name('services');
        Route::get('order-drafts', [ClientApiController::class, 'drafts'])->name('drafts');
        Route::post('order-drafts', [ClientApiController::class, 'draft_store'])->middleware('throttle:10,1,client-draft')->name('drafts.store');
        Route::get('order-drafts/{draft}', [ClientApiController::class, 'draft_show'])->name('drafts.show');
        Route::put('order-drafts/{draft}', [ClientApiController::class, 'draft_save'])->middleware('throttle:120,1,client-draft-save')->name('drafts.save');
        Route::post('order-drafts/{draft}/submit', [ClientApiController::class, 'draft_submit'])->middleware('throttle:10,1,client-draft-submit')->name('drafts.submit');
        Route::delete('order-drafts/{draft}', [ClientApiController::class, 'draft_destroy'])->name('drafts.destroy');
        Route::get('quotations/{reference}', [ClientApiController::class, 'quotation_show'])->name('quotations.show');
        Route::post('quotations/{reference}/approve', [ClientApiController::class, 'quotation_approve'])->middleware('throttle:10,1')->name('quotations.approve');
        Route::post('quotations/{reference}/reject', [ClientApiController::class, 'quotation_reject'])->middleware('throttle:10,1')->name('quotations.reject');
        Route::get('projects/{id}', [ClientApiController::class, 'project_show'])->name('projects.show');
        Route::post('projects/{id}/messages', [ClientApiController::class, 'project_message'])->middleware('throttle:30,1')->name('projects.messages');
        Route::post('projects/{id}/review', [ClientApiController::class, 'project_review'])->middleware('throttle:10,1,client-review')->name('projects.review');
        Route::post('deliverable-versions/{version}/decision', [ClientApiController::class, 'deliverable_decide'])->middleware('throttle:20,1')->name('deliverables.decide');
    });

    // Staff: read only, own data only. The token is made inside the staff portal.
    Route::prefix('staff')->name('staff.')->middleware(['auth:sanctum', 'staff.api', 'throttle:120,1'])->group(function () {
        Route::get('me', [StaffApiController::class, 'me'])->name('me');
        Route::get('tasks', [StaffApiController::class, 'tasks'])->name('tasks');
        Route::get('alerts', [StaffApiController::class, 'alerts'])->name('alerts');
        Route::get('leave', [StaffApiController::class, 'leave'])->name('leave');
        Route::get('payslips', [StaffApiController::class, 'payslips'])->name('payslips');
        Route::post('leave-requests', [StaffApiController::class, 'requestLeave'])->middleware('throttle:10,1')->name('leave.request');
        Route::post('alerts/read', [StaffApiController::class, 'readAlerts'])->name('alerts.read');
        Route::get('attendance', [StaffApiController::class, 'attendance'])->name('attendance');
        Route::post('attendance/start', [StaffApiController::class, 'attendanceStart'])->middleware('throttle:20,1,staff-clock')->name('attendance.start');
        Route::post('attendance/break', [StaffApiController::class, 'attendanceBreak'])->middleware('throttle:30,1,staff-clock')->name('attendance.break');
        Route::post('attendance/end', [StaffApiController::class, 'attendanceEnd'])->middleware('throttle:20,1,staff-clock')->name('attendance.end');
        Route::get('task-statuses', [StaffApiController::class, 'statuses'])->name('task-statuses');
        Route::post('tasks/{task}/status', [StaffApiController::class, 'taskStatus'])->middleware('throttle:60,1,staff-task')->name('tasks.status');
        Route::get('announcements', [StaffApiController::class, 'announcements'])->name('announcements');
        Route::get('leave-requests', [StaffApiController::class, 'leaveRequests'])->name('leave.requests');
        Route::post('leave-requests/{leave}/cancel', [StaffApiController::class, 'cancelLeave'])->middleware('throttle:10,1,staff-leave-cancel')->name('leave.cancel');
        Route::get('expenses', [StaffApiController::class, 'expenses'])->name('expenses');
        Route::post('expenses', [StaffApiController::class, 'submitExpense'])->middleware('throttle:20,1,staff-expense')->name('expenses.submit');
        Route::get('meetings', [StaffApiController::class, 'meetings'])->name('meetings');
        Route::get('chat/rooms', [StaffApiController::class, 'chatRooms'])->name('chat.rooms');
        Route::get('chat/rooms/{room}/messages', [StaffApiController::class, 'chatMessages'])->name('chat.messages');
        Route::post('chat/rooms/{room}/messages', [StaffApiController::class, 'chatSend'])->middleware('throttle:60,1,staff-chat')->name('chat.send');
        Route::get('documents', [StaffApiController::class, 'documents'])->name('documents');
        Route::get('documents/{document}', [StaffApiController::class, 'document'])->name('documents.download');
    });
});
