import { ArrowRight, Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/navigation';
import {
  formatNotificationTypeLabel,
  sanitizeNotificationLinkPath,
} from '../../services/firebase/notificationAndReportValidation';
import { formatWatDateTime } from '../../services/firebase/opportunityValidation';
import { StudentNotificationRecord } from '../../types/notification';

interface NotificationsSectionProps {
  notifications: StudentNotificationRecord[];
  inAppEnabled: boolean;
  emailEnabled: boolean;
  busyKey: string | null;
  onMarkRead: (notificationId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDismiss: (notificationId: string) => Promise<void>;
}

export function NotificationsSection({
  notifications,
  inAppEnabled,
  emailEnabled,
  busyKey,
  onMarkRead,
  onMarkAllRead,
  onDismiss,
}: NotificationsSectionProps) {
  const unreadCount = notifications.filter((item) => !item.read).length;

  return (
    <section
      id="notifications"
      aria-labelledby="workspace-notifications-heading"
      className="scroll-mt-24 rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
    >
      <div className="flex flex-col gap-4 border-b border-[#E5DFD3] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Milestone 7 · Preference-Controlled Inbox
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2
              id="workspace-notifications-heading"
              className="font-serif text-2xl font-semibold text-[#181B22]"
            >
              Notifications
            </h2>
            {unreadCount > 0 && (
              <span className="rounded-md border border-[#B45309]/40 bg-[#FEF3C7]/60 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#B45309]">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="mt-2 max-w-2xl text-sm text-[#545A68]">
            Updates for matching interests, upcoming deadlines, significant
            saved/interested opportunity changes, and experience submission
            reviews. In-app delivery is{' '}
            <strong className="text-[#181B22]">
              {inAppEnabled ? 'enabled' : 'disabled'}
            </strong>
            ; email delivery is{' '}
            <strong className="text-[#181B22]">
              {emailEnabled ? 'enabled' : 'disabled'}
            </strong>{' '}
            in{' '}
            <Link to={ROUTES.PROFILE} className="underline text-[#162A4C]">
              Profile
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={busyKey === 'notif:mark-all'}
              onClick={() => void onMarkAllRead()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {busyKey === 'notif:mark-all' ? 'Marking...' : 'Mark all read'}
              </span>
            </button>
          )}
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="mt-6 rounded-lg border border-[#E5DFD3] bg-[#F3EFE6]/50 p-6">
          <div className="flex items-start gap-3">
            <Bell
              className="mt-0.5 h-5 w-5 shrink-0 text-[#162A4C]"
              aria-hidden="true"
            />
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#181B22]">
                No notifications yet
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#545A68]">
                {inAppEnabled
                  ? 'When new opportunities match your selected interests, deadlines approach, or administrators review your experience submissions, updates will appear here.'
                  : 'In-app notifications are currently turned off in your Profile preferences. Enable them anytime to receive workspace updates.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {notifications.map((item) => {
            const safeLink =
              sanitizeNotificationLinkPath(item.linkPath) ?? ROUTES.WORKSPACE;
            const isMarking = busyKey === `notif:read:${item.id}`;
            const isDismissing = busyKey === `notif:dismiss:${item.id}`;

            return (
              <li
                key={item.id}
                className={`rounded-lg border p-5 transition-colors duration-150 ${
                  item.read
                    ? 'border-[#E5DFD3] bg-[#FBF9F5]/60'
                    : 'border-[#162A4C]/35 bg-[#F3EFE6]/50'
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono uppercase tracking-wider text-[#B45309]">
                        {formatNotificationTypeLabel(item.type)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#545A68]">
                        {formatWatDateTime(item.createdAt)}
                      </span>
                      {!item.read && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#162A4C]">
                            Unread
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-2 font-serif text-lg font-semibold text-[#181B22]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#545A68]">
                      {item.body}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Link
                        to={safeLink}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150"
                      >
                        <span>Open destination</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>

                      {!item.read && (
                        <button
                          type="button"
                          disabled={isMarking || isDismissing}
                          onClick={() => void onMarkRead(item.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isMarking ? 'Saving...' : 'Mark read'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isDismissing || isMarking}
                        onClick={() => void onDismiss(item.id)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-medium text-[#B45309] hover:bg-[#FEF3C7]/40 disabled:opacity-60 transition-colors duration-150"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isDismissing ? 'Dismissing...' : 'Dismiss'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
