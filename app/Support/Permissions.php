<?php

namespace App\Support;

final class Permissions
{
    public const BUSINESS_VIEW = 'business.view';

    public const BUSINESS_MANAGE = 'business.manage';

    public const LOCATIONS_VIEW = 'locations.view';

    public const LOCATIONS_MANAGE = 'locations.manage';

    public const MEMBERS_VIEW = 'members.view';

    public const MEMBERS_MANAGE = 'members.manage';

    public const REPORTS_VIEW = 'reports.view';

    public const REPORTS_CONSOLIDATED = 'reports.consolidated';

    public const LEDGER_VIEW = 'ledger.view';

    public const LEDGER_VIEW_ALL = 'ledger.view.all';

    public const LEDGER_SALE = 'ledger.sale';

    public const LEDGER_EXPENSE = 'ledger.expense';

    public const LEDGER_WITHDRAW = 'ledger.withdraw';

    public const LEDGER_DELETE = 'ledger.delete';

    public const INVENTORY_VIEW = 'inventory.view';

    public const INVENTORY_MANAGE = 'inventory.manage';

    public const INVENTORY_SELL = 'inventory.sell';

    public const CREDIT_VIEW = 'credit.view';

    public const CREDIT_MANAGE = 'credit.manage';

    public const SHIELD_VIEW = 'shield.view';

    public const SHIELD_MANAGE = 'shield.manage';

    public const AUDIT_VIEW = 'audit.view';

    /** @return array<string, array{name: string, group: string}> */
    public static function catalogue(): array
    {
        return [
            self::BUSINESS_VIEW => ['name' => 'View business', 'group' => 'business'],
            self::BUSINESS_MANAGE => ['name' => 'Manage business', 'group' => 'business'],
            self::LOCATIONS_VIEW => ['name' => 'View locations', 'group' => 'locations'],
            self::LOCATIONS_MANAGE => ['name' => 'Manage locations', 'group' => 'locations'],
            self::MEMBERS_VIEW => ['name' => 'View team members', 'group' => 'members'],
            self::MEMBERS_MANAGE => ['name' => 'Manage team members', 'group' => 'members'],
            self::REPORTS_VIEW => ['name' => 'View reports', 'group' => 'reports'],
            self::REPORTS_CONSOLIDATED => ['name' => 'View all-locations reports', 'group' => 'reports'],
            self::LEDGER_VIEW => ['name' => 'View ledger', 'group' => 'ledger'],
            self::LEDGER_VIEW_ALL => ['name' => 'View all staff records', 'group' => 'ledger'],
            self::LEDGER_SALE => ['name' => 'Record sales', 'group' => 'ledger'],
            self::LEDGER_EXPENSE => ['name' => 'Record expenses', 'group' => 'ledger'],
            self::LEDGER_WITHDRAW => ['name' => 'Record withdrawals', 'group' => 'ledger'],
            self::LEDGER_DELETE => ['name' => 'Delete ledger entries', 'group' => 'ledger'],
            self::INVENTORY_VIEW => ['name' => 'View inventory', 'group' => 'inventory'],
            self::INVENTORY_MANAGE => ['name' => 'Manage inventory', 'group' => 'inventory'],
            self::INVENTORY_SELL => ['name' => 'Sell from inventory', 'group' => 'inventory'],
            self::CREDIT_VIEW => ['name' => 'View credit book', 'group' => 'credit'],
            self::CREDIT_MANAGE => ['name' => 'Manage credit book', 'group' => 'credit'],
            self::SHIELD_VIEW => ['name' => 'View levy shield', 'group' => 'shield'],
            self::SHIELD_MANAGE => ['name' => 'Manage levy shield', 'group' => 'shield'],
            self::AUDIT_VIEW => ['name' => 'View audit log', 'group' => 'audit'],
        ];
    }

    /** @return array<string, string> role key => label */
    public static function roles(): array
    {
        return [
            'owner' => 'Owner',
            'admin' => 'Administrator',
            'manager' => 'Manager',
            'sales' => 'Sales rep',
            'inventory' => 'Inventory officer',
            'accountant' => 'Accountant',
        ];
    }

    /** @return array<string, list<string>> */
    public static function roleDefaults(): array
    {
        $all = array_keys(self::catalogue());

        return [
            'owner' => $all,
            'admin' => array_values(array_diff($all, [self::BUSINESS_MANAGE])),
            'manager' => [
                self::BUSINESS_VIEW, self::LOCATIONS_VIEW, self::MEMBERS_VIEW,
                self::REPORTS_VIEW, self::LEDGER_VIEW, self::LEDGER_VIEW_ALL,
                self::LEDGER_SALE, self::LEDGER_EXPENSE, self::LEDGER_WITHDRAW,
                self::INVENTORY_VIEW, self::INVENTORY_MANAGE, self::INVENTORY_SELL,
                self::CREDIT_VIEW, self::CREDIT_MANAGE, self::SHIELD_VIEW, self::SHIELD_MANAGE,
            ],
            'sales' => [
                self::BUSINESS_VIEW, self::LOCATIONS_VIEW, self::REPORTS_VIEW,
                self::LEDGER_VIEW, self::LEDGER_SALE,
                self::INVENTORY_VIEW, self::INVENTORY_SELL, self::CREDIT_VIEW,
            ],
            'inventory' => [
                self::BUSINESS_VIEW, self::LOCATIONS_VIEW, self::REPORTS_VIEW,
                self::LEDGER_VIEW, self::INVENTORY_VIEW, self::INVENTORY_MANAGE,
            ],
            'accountant' => [
                self::BUSINESS_VIEW, self::LOCATIONS_VIEW, self::REPORTS_VIEW,
                self::REPORTS_CONSOLIDATED, self::LEDGER_VIEW, self::LEDGER_VIEW_ALL,
                self::INVENTORY_VIEW, self::CREDIT_VIEW, self::AUDIT_VIEW,
            ],
        ];
    }

    public static function isValidRole(string $role): bool
    {
        return array_key_exists($role, self::roles());
    }
}
