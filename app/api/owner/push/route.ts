// Compatibility with older owner panels. Team devices use /api/admin/push.
import {pushHandlers} from '../../../../lib/team-push-api';
import {pushRecipient} from '../../../../lib/push-recipient';
const handlers=pushHandlers(request=>pushRecipient(request,true));
export const GET=handlers.GET;
export const POST=handlers.POST;
export const DELETE=handlers.DELETE;
