package com.christianappempire.scrappydog

import android.app.Application
import com.google.android.gms.ads.MobileAds

class ScrappyApp : Application() {
    override fun onCreate() {
        super.onCreate()
        MobileAds.initialize(this) {}
    }
}
