<?php

return [
    // SEC-11: wrong passwords before a staff account is locked.
    'lock_after' => (int) env('ADMIN_LOCK_AFTER', 5),

    // SEC-09: days before a staff password must be changed (0 = never).
    'password_days' => (int) env('ADMIN_PASSWORD_DAYS', 90),

    // SEC-01: two-step sign-in is the person's own choice (Two-step sign-in in the side menu, on or off with their
    // password), because not everyone has a smartphone. The mother admin can still make it mandatory for all staff
    // on that page; set TWO_FACTOR_DEFAULT=true to make mandatory the starting point.
    'two_factor_default' => (bool) env('TWO_FACTOR_DEFAULT', false),

    // SEC-14: path of the ClamAV scanner, e.g. /usr/bin/clamdscan. Empty = uploads are not scanned.
    'clamav' => env('CLAMAV_PATH'),

    // Nightly off-site backup (`backup:offsite`): an rclone "remote:folder" (e.g. a Google Drive crypt remote), empty = switched off.
    'offsite' => [
        'remote' => env('OFFSITE_BACKUP_REMOTE'),
        'binary' => env('OFFSITE_BACKUP_RCLONE', '/usr/bin/rclone'),
        'keep_days' => (int) env('OFFSITE_BACKUP_KEEP_DAYS', 14),
    ],

    // PAY-11: path of qpdf, e.g. /usr/bin/qpdf. Empty = payslips are not emailed as files.
    'qpdf' => env('QPDF_PATH'),

    // PRM-13: details HR can be kept from seeing (switched on in the agency settings).
    'privacy' => [
        'hide_birth' => ['date_of_birth'],
        'hide_home' => ['phone', 'present_address', 'permanent_address'],
        'hide_personal' => ['personal_email', 'emergency_contact_name', 'emergency_contact_phone'],
    ],

    // SEC-16: downloads that take data out of the system, logged each time.
    'export_routes' => [
        'admin.payroll.bank-list', 'admin.accounting.journal.export', 'admin.configuration.backup', 'admin.employees.documents.download', 'admin.meal-management.report.export',
        'admin.transactions.export*', 'admin.subscriptions.export*', 'admin.leads.export*',
    ],

    // SEC-03: ask for the password again before the actions listed below.
    'confirm_sensitive' => (bool) env('SECURITY_CONFIRM_SENSITIVE', true),
    'confirm_minutes' => 15,
    'sensitive_routes' => [
        'admin.configuration.restore.store',
        'admin.accounting.close-year',
        'admin.accounting.reopen-books',
        'admin.payroll.salary', 'admin.payroll.bank', 'admin.payroll.decide', 'admin.payroll.paid', 'admin.payroll.reopen.decide',
        'admin.payroll.generate', 'admin.payroll.adjust', 'admin.payroll.approval', 'admin.payroll.reopen', 'admin.payroll.advances.store', 'admin.payroll.advances.stop', 'admin.payroll.items.store',
        'admin.employees.store', 'admin.employees.suspend', 'admin.employees.reinstate', 'admin.employees.offboarding.complete',
        'admin.payroll.cash', 'admin.payroll.items.toggle',
        'admin.emergency.toggle', 'admin.emergency.suspend', 'admin.emergency.restore', 'admin.companies.merge',
        'admin.roles.store', 'admin.roles.update', 'admin.roles.destroy',
        'admin.configuration.modules.update',
        'admin.configuration.agency.update',
        // erasing the record of what happened, or the rule that a reason must be written
        'admin.application-log.destroy', 'admin.application-log.clear',
        'screen.reasons.save',
        'admin.users.store', 'admin.users.update', 'admin.users.destroy',
        'admin.storage-cleanup.*',
        'screen.recycle-bin.erase',
    ],

    // Downloads that ask for the password too: these hand over everything.
    'sensitive_downloads' => ['admin.configuration.backup'],
];
