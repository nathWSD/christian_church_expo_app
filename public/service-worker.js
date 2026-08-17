// Listen for push notifications from Expo
self.addEventListener("push", function (event) {
  if (!event.data) return;

  try {
    const data = event.data.json();

    // Customize how the browser displays the notification
    const options = {
      body: data.body,
      icon: data.icon || "/assets/images/splash-icon.png", // Fallback icon
      badge: "/assets/images/splash-icon.png",
      data: data.data, // Contains your domain, targetId, etc.
      vibrate: [200, 100, 200],
    };

    event.waitUntil(
      self.registration.showNotification(data.title || "Church App", options),
    );
  } catch (e) {
    console.error("Error processing Web Push", e);
  }
});

// Listen for the user clicking the browser notification
self.addEventListener("notificationclick", function (event) {
  event.notification.close();

  // Extract your routing data
  const payload = event.notification.data;
  let targetUrl = "/";

  if (payload && payload.url) {
    targetUrl = payload.url; // Use the Web Link generated in your Edge Function
  }

  // Open the browser tab to the correct chat/course
  event.waitUntil(
    clients.matchAll({ type: "window" }).then((windowClients) => {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (
          client.url.includes("christian-church.netlify.app") &&
          "focus" in client
        ) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    }),
  );
});
