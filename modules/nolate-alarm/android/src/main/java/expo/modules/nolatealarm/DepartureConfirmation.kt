package expo.modules.nolatealarm

import android.app.Activity
import android.app.AlertDialog

// Native alarm and push payloads do not carry authoritative sharing permissions.
internal fun Activity.showDepartureConfirmation(
  onCancel: () -> Unit = {},
  onConfirm: () -> Unit
): AlertDialog = AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
  .setTitle(R.string.nolate_departure_confirm_title)
  .setMessage(R.string.nolate_departure_confirm_message)
  .setNegativeButton(android.R.string.cancel) { _, _ -> onCancel() }
  .setOnCancelListener { onCancel() }
  .setPositiveButton(R.string.nolate_departure_confirm_action) { _, _ -> onConfirm() }
  .show()
