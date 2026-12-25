<?php

return [
    'email' => env('SUPPORT_EMAIL', 'support@daililife.site'),
    'notification_email' => env('SUPPORT_NOTIFICATION_EMAIL', env('MAIL_FROM_ADDRESS')),
    'max_attachments' => (int) env('SUPPORT_MAX_ATTACHMENTS', 5),
    'max_attachment_kb' => (int) env('SUPPORT_MAX_ATTACHMENT_KB', 10240),
    'allowed_mimes' => ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
];
