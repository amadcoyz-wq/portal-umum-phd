<?php
/**
 * Copy this file to config/secrets.php on the hosting server.
 * Put the same API_KEY value as the Script Property API_KEY in this file.
 * Never upload config/secrets.php to a public repository or share its contents.
 */
return [
    'admin_phd_web_app_url' => 'https://script.google.com/macros/s/AKfycbzcASX8aFYIszyU-XNVA_R9OdgE7lXX4_P0-Oy3S_GsPwEBNhCQg7NYkImE17ZaNet_qQ/exec',
    'admin_phd_api_key' => '987321654987321654987321654987321654',

    // Keep false until you have confirmed that the BOOKING TANGGAL tab already exists.
    // The existing Apps Script read function may create that tab if it is missing.
    'allow_data_register_read' => false,
];
