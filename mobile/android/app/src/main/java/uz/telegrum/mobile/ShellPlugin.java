package uz.telegrum.mobile;

import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONException;

@CapacitorPlugin(name = "TelegrumShell")
public class ShellPlugin extends Plugin {

    private static final String FOLDER = Environment.DIRECTORY_DOWNLOADS + "/Telegrum/";
    private static final Uri DOWNLOADS = MediaStore.Downloads.EXTERNAL_CONTENT_URI;

    @Override
    protected void handleOnResume() {
        // Android lets an app start such a service only while it is on the screen
        ContextCompat.startForegroundService(getContext(), new Intent(getContext(), ConnectionService.class));
    }

    @Override
    protected void handleOnDestroy() {
        getContext().stopService(new Intent(getContext(), ConnectionService.class));
    }

    @PluginMethod
    public void setBars(PluginCall call) {
        int color;
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException e) {
            call.reject("Bad color");
            return;
        }
        boolean isDark = call.getBoolean("isDark", false);
        getActivity().runOnUiThread(() -> {
            getActivity().findViewById(android.R.id.content).setBackgroundColor(color);
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(
                getActivity().getWindow(),
                getActivity().getWindow().getDecorView()
            );
            bars.setAppearanceLightStatusBars(!isDark);
            bars.setAppearanceLightNavigationBars(!isDark);
            call.resolve();
        });
    }

    /** The file stays hidden from other apps until it is finished */
    @PluginMethod
    public void startFile(PluginCall call) {
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, call.getString("name"));
        values.put(MediaStore.Downloads.MIME_TYPE, call.getString("mimeType"));
        values.put(MediaStore.Downloads.RELATIVE_PATH, FOLDER);
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri;
        try {
            uri = resolver().insert(DOWNLOADS, values);
        } catch (IllegalArgumentException | IllegalStateException e) {
            uri = null;
        }
        if (uri == null) {
            call.reject("Cannot create the file");
            return;
        }
        // A string, because a JS number is not a long
        call.resolve(new JSObject().put("id", String.valueOf(ContentUris.parseId(uri))));
    }

    @PluginMethod
    public void appendToFile(PluginCall call) {
        try (OutputStream out = resolver().openOutputStream(getUri(call), "wa")) {
            out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            call.resolve();
        } catch (IOException | RuntimeException e) {
            call.reject("Cannot write the file");
        }
    }

    @PluginMethod
    public void finishFile(PluginCall call) {
        Uri uri = getUri(call);
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.IS_PENDING, 0);
        resolver().update(uri, values, null, null);
        // The system adds a number to a name that is taken
        try (Cursor cursor = resolver().query(uri, new String[] { MediaStore.Downloads.DISPLAY_NAME }, null, null, null)) {
            if (cursor == null || !cursor.moveToFirst()) {
                call.reject("The file is lost");
                return;
            }
            call.resolve(new JSObject().put("path", FOLDER + cursor.getString(0)));
        }
    }

    @PluginMethod
    public void cancelFile(PluginCall call) {
        resolver().delete(getUri(call), null, null);
        call.resolve();
    }

    @PluginMethod
    public void openFile(PluginCall call) {
        String path = call.getString("path", "");
        Uri uri = null;
        if (path.startsWith(FOLDER)) {
            try (
                Cursor cursor = resolver().query(
                    DOWNLOADS,
                    new String[] { MediaStore.Downloads._ID },
                    MediaStore.Downloads.RELATIVE_PATH + "=? AND " + MediaStore.Downloads.DISPLAY_NAME + "=?",
                    new String[] { FOLDER, path.substring(FOLDER.length()) },
                    null
                )
            ) {
                if (cursor != null && cursor.moveToFirst()) uri = ContentUris.withAppendedId(DOWNLOADS, cursor.getLong(0));
            }
        }
        if (uri != null) {
            Intent view = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, resolver().getType(uri))
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            try {
                getActivity().startActivity(view);
            } catch (ActivityNotFoundException e) {
                showDownloads();
            }
        }
        call.resolve(new JSObject().put("isFound", uri != null));
    }

    @PluginMethod
    public void openDownloads(PluginCall call) {
        showDownloads();
        call.resolve();
    }

    /** Copies files and folders of the running web build, which lies in the APK or, after an update, in a folder */
    @PluginMethod
    public void copyApp(PluginCall call) {
        String base = getBridge().getServerBasePath();
        File target = new File(getContext().getFilesDir(), call.getString("folder", ""));
        try {
            for (Object entry : call.getArray("entries").toList()) {
                copy(base + "/" + entry, new File(target, (String) entry), base.startsWith("/"));
            }
            call.resolve();
        } catch (IOException | JSONException e) {
            call.reject("Cannot copy the app", e);
        }
    }

    private void copy(String from, File to, boolean isFile) throws IOException {
        // Only folders have no dot in the name. Asking the assets about each of 11,000 images takes minutes
        if (!to.getName().contains(".")) {
            String[] children = isFile ? new File(from).list() : getContext().getAssets().list(from);
            if (children == null) throw new IOException("No folder " + from);
            to.mkdirs();
            for (String child : children) copy(from + "/" + child, new File(to, child), isFile);
            return;
        }
        try (
            InputStream in = isFile ? new FileInputStream(from) : getContext().getAssets().open(from);
            OutputStream out = new FileOutputStream(to)
        ) {
            byte[] buffer = new byte[65536];
            for (int length = in.read(buffer); length != -1; length = in.read(buffer)) out.write(buffer, 0, length);
        }
    }

    private void showDownloads() {
        try {
            getActivity().startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS));
        } catch (ActivityNotFoundException e) {
            // A phone without a files app
        }
    }

    private Uri getUri(PluginCall call) {
        return ContentUris.withAppendedId(DOWNLOADS, Long.parseLong(call.getString("id", "0")));
    }

    private ContentResolver resolver() {
        return getContext().getContentResolver();
    }
}
